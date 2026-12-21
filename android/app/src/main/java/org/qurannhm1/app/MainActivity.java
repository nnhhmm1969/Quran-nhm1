package org.qurannhm1.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.ServiceWorkerClientCompat;
import androidx.webkit.ServiceWorkerControllerCompat;
import androidx.webkit.WebViewFeature;
import java.io.*;
import java.util.*;
import android.os.Build;
import android.view.WindowInsets;
import android.view.WindowInsetsController;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private WebView web;
    private WebViewAssetLoader loader;
    private ValueCallback<Uri[]> chooser;
    private PermissionRequest mic;
    private boolean trusted(Uri uri) { return uri != null && "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && (uri.getPort() == -1 || uri.getPort() == 443); }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web,new ViewGroup.LayoutParams(-1,-1));
        if (Build.VERSION.SDK_INT >= 35) web.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            return insets;
        });
        web.setBackgroundColor(0xffF6EFE0);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(true);s.setSupportZoom(false);
        loader=new WebViewAssetLoader.Builder().addPathHandler("/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
        if(WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_BASIC_USAGE) && WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_SHOULD_INTERCEPT_REQUEST)){
            ServiceWorkerControllerCompat.getInstance().setServiceWorkerClient(new ServiceWorkerClientCompat(){
                @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest req){ return local(req); }
            });
        }
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){return local(req);}
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(trusted(uri)){if(uri.getPath()!=null&&uri.getPath().endsWith(".pdf")){openBundledPdf(uri);return true;}return false;}
                if(req.isForMainFrame()&&("https".equals(uri.getScheme())||"http".equals(uri.getScheme()))){openExternal(uri);return true;}
                return req.isForMainFrame();
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(chooser!=null)chooser.onReceiveValue(null);chooser=cb;
                try{startActivityForResult(params.createIntent(),81);return true;}catch(Exception e){chooser.onReceiveValue(null);chooser=null;return false;}
            }
            @Override public void onPermissionRequest(PermissionRequest request){
                runOnUiThread(()->{
                    if(!trusted(request.getOrigin())||!Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){request.deny();return;}
                    if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    else {if(mic!=null)mic.deny();mic=request;requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},82);}
                });
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request){if(mic==request)mic=null;}
        });
        web.setDownloadListener((url,ua,disposition,mime,len)->{Uri u=Uri.parse(url);if(trusted(u)&&u.getPath()!=null&&u.getPath().endsWith(".pdf"))openBundledPdf(u);else if("https".equals(u.getScheme()))openExternal(u);else Toast.makeText(this,"افتح الملف من قسم البيانات",Toast.LENGTH_LONG).show();});
        if(state==null||web.restoreState(state)==null)web.loadUrl(START);
    }
    private WebResourceResponse local(WebResourceRequest req){
        Uri u=req.getUrl();if(!trusted(u))return null;
        String path=u.getPath();if(path==null)return null;
        if(path.equals("/"))return loader.shouldInterceptRequest(Uri.parse(START));
        if(path.startsWith("/api/"))return new WebResourceResponse("application/json","UTF-8",503,"Offline API unavailable",Collections.emptyMap(),new ByteArrayInputStream("{}".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        return loader.shouldInterceptRequest(u);
    }
    private void openExternal(Uri uri){try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(Exception e){Toast.makeText(this,"لا يوجد تطبيق لفتح الرابط",Toast.LENGTH_SHORT).show();}}
    private void openBundledPdf(Uri uri){
        String path=uri.getPath();if(path==null||!path.matches("/bayan-data/bayanat_for_20[0-9]{2}\\.pdf"))return;
        new Thread(()->{try{
            File dir=new File(getCacheDir(),"documents");dir.mkdirs();
            File out=new File(dir,new File(path).getName());
            if(!out.exists())try(InputStream input=getAssets().open(path.substring(1));OutputStream output=new FileOutputStream(out)){byte[] buf=new byte[32768];int n;while((n=input.read(buf))!=-1)output.write(buf,0,n);}
            Uri content=FileProvider.getUriForFile(this,getPackageName()+".files",out);
            runOnUiThread(()->{try{Intent i=new Intent(Intent.ACTION_VIEW);i.setDataAndType(content,"application/pdf");i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivity(i);}catch(Exception e){Toast.makeText(this,"ثبّت قارئ PDF لفتح الملف الأصلي",Toast.LENGTH_LONG).show();}});
        }catch(Exception e){runOnUiThread(()->Toast.makeText(this,"تعذر فتح البيان",Toast.LENGTH_SHORT).show());}}).start();
    }
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==81&&chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));chooser=null;}}
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){super.onRequestPermissionsResult(request,permissions,results);if(request==82&&mic!=null){if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)mic.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});else mic.deny();mic=null;}}
    @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
    @Override protected void onSaveInstanceState(Bundle b){web.saveState(b);super.onSaveInstanceState(b);}
    @Override protected void onDestroy(){if(chooser!=null)chooser.onReceiveValue(null);if(mic!=null)mic.deny();web.destroy();super.onDestroy();}
}
