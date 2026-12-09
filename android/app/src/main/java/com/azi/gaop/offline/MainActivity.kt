package com.azi.gaop.offline

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.ConnectionInfo
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback
import com.google.android.gms.nearby.connection.ConnectionResolution
import com.google.android.gms.nearby.connection.ConnectionsClient
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo
import com.google.android.gms.nearby.connection.Payload
import com.google.android.gms.nearby.connection.PayloadCallback
import com.google.android.gms.nearby.connection.PayloadTransferUpdate
import com.google.android.gms.nearby.connection.Strategy
import com.google.android.gms.tasks.Task
import java.nio.charset.StandardCharsets
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

class MainActivity : Activity() {
    companion object {
        private const val SERVICE_ID = "com.azi.gaop.offline"
        private const val REQUEST_PERMISSIONS = 710
    }

    private lateinit var client: ConnectionsClient
    private lateinit var statusView: TextView
    private lateinit var logView: TextView
    private lateinit var input: EditText
    private val connected = ConcurrentHashMap.newKeySet<String>()
    private val discovered = ConcurrentHashMap.newKeySet<String>()

    private val lifecycleCallback = object : ConnectionLifecycleCallback() {
        override fun onConnectionInitiated(endpointId: String, info: ConnectionInfo) {
            log("درخواست ارتباط از: ${info.endpointName}")
            client.acceptConnection(endpointId, payloadCallback)
        }

        override fun onConnectionResult(endpointId: String, result: ConnectionResolution) {
            if (result.status.isSuccess) {
                connected.add(endpointId)
                status("متصل شدی به ${connected.size} دستگاه نزدیک")
                log("ارتباط مستقیم برقرار شد: $endpointId")
            } else {
                log("اتصال برقرار نشد؛ دوباره تلاش کن.")
            }
        }

        override fun onDisconnected(endpointId: String) {
            connected.remove(endpointId)
            status(if (connected.isEmpty()) "هیچ دستگاهی وصل نیست" else "${connected.size} دستگاه متصل")
            log("ارتباط قطع شد: $endpointId")
        }
    }

    private val payloadCallback = object : PayloadCallback() {
        override fun onPayloadReceived(endpointId: String, payload: Payload) {
            val bytes = payload.asBytes() ?: return
            val message = String(bytes, StandardCharsets.UTF_8)
            log("دریافتی از دستگاه نزدیک: $message")
        }

        override fun onPayloadTransferUpdate(endpointId: String, update: PayloadTransferUpdate) = Unit
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        client = Nearby.getConnectionsClient(this)
        buildScreen()
        if (hasPermissions()) startNearby() else requestNeededPermissions()
    }

    private fun buildScreen() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(28, 36, 28, 24)
            setBackgroundColor(0xFF101923.toInt())
        }
        val title = TextView(this).apply {
            text = "AZi Gaop — ارتباط آفلاین"
            textSize = 23f
            setTextColor(0xFFF2F5F8.toInt())
            gravity = Gravity.CENTER
        }
        statusView = TextView(this).apply {
            text = "در حال آماده‌سازی..."
            textSize = 15f
            setTextColor(0xFFB8D8D0.toInt())
            setPadding(0, 18, 0, 18)
            gravity = Gravity.CENTER
        }
        val startButton = Button(this).apply {
            text = "جست‌وجوی گوشی‌های نزدیک"
            setOnClickListener { if (hasPermissions()) startNearby() else requestNeededPermissions() }
        }
        val scroll = ScrollView(this)
        logView = TextView(this).apply {
            text = "پیام‌ها و رویدادهای ارتباط در اینجا نمایش داده می‌شوند.\n"
            textSize = 15f
            setTextColor(0xFFE7EDF2.toInt())
            setPadding(12, 12, 12, 12)
        }
        scroll.addView(logView)
        input = EditText(this).apply {
            hint = "پیام خود را بنویس..."
            textSize = 16f
            setTextColor(0xFFFFFFFF.toInt())
            setHintTextColor(0xFF9BAAB8.toInt())
            setSingleLine(true)
        }
        val sendButton = Button(this).apply {
            text = "ارسال به دستگاه‌های متصل"
            setOnClickListener { sendMessage() }
        }
        root.addView(title)
        root.addView(statusView)
        root.addView(startButton)
        root.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        root.addView(input)
        root.addView(sendButton)
        setContentView(root)
    }

    private fun startNearby() {
        if (!hasPermissions()) {
            requestNeededPermissions()
            return
        }
        status("در حال جست‌وجوی دستگاه‌های نزدیک؛ بلوتوث و Wi-Fi را روشن کن")
        val strategy = Strategy.P2P_CLUSTER
        val advertising = client.startAdvertising(
            Build.MODEL,
            SERVICE_ID,
            lifecycleCallback,
            com.google.android.gms.nearby.connection.AdvertisingOptions.Builder()
                .setStrategy(strategy)
                .build()
        )
        val discovery = client.startDiscovery(
            SERVICE_ID,
            object : com.google.android.gms.nearby.connection.EndpointDiscoveryCallback() {
                override fun onEndpointFound(endpointId: String, info: DiscoveredEndpointInfo) {
                    if (discovered.add(endpointId)) {
                        log("گوشی نزدیک پیدا شد: ${info.endpointName}؛ درخواست اتصال...")
                        client.requestConnection(Build.MODEL, endpointId, lifecycleCallback)
                    }
                }

                override fun onEndpointLost(endpointId: String) {
                    discovered.remove(endpointId)
                    log("دستگاه از محدوده خارج شد.")
                }
            },
            com.google.android.gms.nearby.connection.DiscoveryOptions.Builder()
                .setStrategy(strategy)
                .build()
        )
        reportTask(advertising, "آماده دریافت ارتباط")
        reportTask(discovery, "جست‌وجو آغاز شد")
    }

    private fun reportTask(task: Task<Void>, successText: String) {
        task.addOnSuccessListener { log(successText) }
            .addOnFailureListener { error ->
                log("خطای ارتباط نزدیک: ${error.localizedMessage ?: "نامشخص"}")
                status("ارتباط آماده نشد؛ مجوزها و بلوتوث/Wi-Fi را بررسی کن")
            }
    }

    private fun sendMessage() {
        val message = input.text.toString().trim()
        if (message.isEmpty()) return
        if (connected.isEmpty()) {
            log("هنوز گوشی دیگری متصل نیست؛ ابتدا جست‌وجو کن.")
            return
        }
        val payload = Payload.fromBytes(message.toByteArray(StandardCharsets.UTF_8))
        client.sendPayload(connected.toList(), payload)
            .addOnSuccessListener {
                log("ارسال شد: $message")
                input.text.clear()
            }
            .addOnFailureListener { log("ارسال ناموفق: ${it.localizedMessage}") }
    }

    private fun hasPermissions(): Boolean = neededPermissions().all {
        ContextCompat.checkSelfPermission(this, it) == PackageManager.PERMISSION_GRANTED
    }

    private fun neededPermissions(): Array<String> {
        val permissions = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= 31) {
            permissions += Manifest.permission.BLUETOOTH_SCAN
            permissions += Manifest.permission.BLUETOOTH_CONNECT
            permissions += Manifest.permission.BLUETOOTH_ADVERTISE
        } else {
            permissions += Manifest.permission.ACCESS_FINE_LOCATION
        }
        if (Build.VERSION.SDK_INT >= 33) permissions += Manifest.permission.NEARBY_WIFI_DEVICES
        return permissions.toTypedArray()
    }

    private fun requestNeededPermissions() {
        ActivityCompat.requestPermissions(this, neededPermissions(), REQUEST_PERMISSIONS)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQUEST_PERMISSIONS) {
            if (hasPermissions()) startNearby() else {
                status("برای ارتباط آفلاین باید مجوز دستگاه‌های نزدیک را فعال کنی")
                log("مجوز لازم داده نشد.")
            }
        }
    }

    private fun status(value: String) {
        runOnUiThread { statusView.text = value }
    }

    private fun log(value: String) {
        runOnUiThread {
            val time = SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(Date())
            logView.append("[$time] $value\n")
        }
    }

    override fun onDestroy() {
        if (::client.isInitialized) client.stopAllEndpoints()
        super.onDestroy()
    }
}
