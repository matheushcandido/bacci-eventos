package expo.modules.bluetoothprinter

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException
import java.util.UUID

private val SPP_UUID: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

class BluetoothUnavailableException :
  CodedException("ERR_BT_UNAVAILABLE", "Este aparelho não tem Bluetooth.", null)

class BluetoothDisabledException :
  CodedException("ERR_BT_DISABLED", "O Bluetooth está desligado.", null)

class BluetoothPermissionException :
  CodedException("ERR_BT_PERMISSION", "Permissão de Bluetooth negada.", null)

class PrinterConnectionException(cause: Throwable?) :
  CodedException("ERR_BT_CONNECT", "Não foi possível conectar à impressora. Ela está ligada e por perto?", cause)

/**
 * Impressora térmica Bluetooth "clássica" (perfil serial SPP), o padrão das
 * impressoras genéricas de 58 mm. O pareamento é feito nas configurações do
 * Android; aqui só listamos os aparelhos pareados e enviamos bytes ESC/POS.
 */
class BluetoothPrinterModule : Module() {
  private var socket: BluetoothSocket? = null
  private var socketAddress: String? = null
  private val lock = Any()

  private val context: Context
    get() = appContext.reactContext ?: throw BluetoothUnavailableException()

  private fun adapter(): BluetoothAdapter {
    val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    return manager?.adapter ?: throw BluetoothUnavailableException()
  }

  private fun closeSocket() {
    try {
      socket?.close()
    } catch (_: IOException) {
    }
    socket = null
    socketAddress = null
  }

  @SuppressLint("MissingPermission")
  private fun connect(address: String): BluetoothSocket {
    val bt = adapter()
    if (!bt.isEnabled) throw BluetoothDisabledException()
    val current = socket
    if (current != null && socketAddress == address && current.isConnected) return current
    closeSocket()
    val device = bt.getRemoteDevice(address)
    try {
      bt.cancelDiscovery()
    } catch (_: SecurityException) {
    }
    val s = try {
      device.createRfcommSocketToServiceRecord(SPP_UUID).also { it.connect() }
    } catch (first: IOException) {
      // Algumas impressoras baratas só aceitam a conexão "insegura".
      try {
        device.createInsecureRfcommSocketToServiceRecord(SPP_UUID).also { it.connect() }
      } catch (second: IOException) {
        throw PrinterConnectionException(second)
      }
    }
    socket = s
    socketAddress = address
    return s
  }

  private fun write(address: String, bytes: ByteArray) {
    try {
      val s = connect(address)
      s.outputStream.write(bytes)
      s.outputStream.flush()
    } catch (e: IOException) {
      // A conexão guardada pode ter caído (impressora desligou). Tenta de novo uma vez.
      closeSocket()
      try {
        val s = connect(address)
        s.outputStream.write(bytes)
        s.outputStream.flush()
      } catch (e2: IOException) {
        closeSocket()
        throw PrinterConnectionException(e2)
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("BluetoothPrinter")

    Function("isAvailable") {
      val manager = appContext.reactContext?.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
      manager?.adapter != null
    }

    Function("isEnabled") {
      val manager = appContext.reactContext?.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
      manager?.adapter?.isEnabled == true
    }

    AsyncFunction("getPairedDevices") {
      val bt = adapter()
      if (!bt.isEnabled) throw BluetoothDisabledException()
      try {
        bt.bondedDevices.map { d ->
          mapOf("name" to (d.name ?: d.address), "address" to d.address)
        }
      } catch (e: SecurityException) {
        throw BluetoothPermissionException()
      }
    }

    AsyncFunction("printBase64") { address: String, data: String ->
      val bytes = Base64.decode(data, Base64.DEFAULT)
      synchronized(lock) {
        try {
          write(address, bytes)
        } catch (e: SecurityException) {
          closeSocket()
          throw BluetoothPermissionException()
        }
      }
    }

    AsyncFunction("disconnect") {
      synchronized(lock) { closeSocket() }
    }

    OnDestroy {
      synchronized(lock) { closeSocket() }
    }
  }
}
