package com.solnaut.chinahistory;

import android.app.Activity;
import android.content.Intent;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;

@CapacitorPlugin(name = "IdentityExport")
public class IdentityExportPlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "");
        String png = call.getString("png", "");
        if (!name.matches("shanheji-identity-[a-z0-9-]+\\.png") || png.isEmpty() || png.length() > 12_000_000) {
            call.reject("无效的身份卡图片");
            return;
        }
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("image/png")
            .putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, picker, "writePng");
    }

    @ActivityCallback
    private void writePng(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        try (var output = getContext().getContentResolver().openOutputStream(data.getData())) {
            if (output == null) throw new IOException("无法访问保存位置");
            output.write(Base64.decode(call.getString("png"), Base64.DEFAULT));
        } catch (IOException | IllegalArgumentException error) {
            call.reject("无法保存身份卡", error);
            return;
        }
        call.resolve(new JSObject().put("saved", true));
    }
}
