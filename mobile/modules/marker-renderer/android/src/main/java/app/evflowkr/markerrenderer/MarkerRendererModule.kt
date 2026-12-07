package app.evflowkr.markerrenderer

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import androidx.core.net.toUri
import com.facebook.react.common.assets.ReactFontManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import kotlin.math.ceil
import kotlin.math.roundToInt

/** 알약 하나에 넣을 값. key는 파일 이름에도 쓰여서 JS가 영문 · 숫자 · '-'만으로 만듦 */
class PillSpec : Record {
  @Field val key: String = ""
  @Field val text: String = ""
  @Field val fill: String = "#000000"
  @Field val textColor: String = "#ffffff"
}

/** 모든 알약이 같이 쓰는 모양 값(pt). 값이 바뀌면 version도 바꿔 예전 캐시 파일을 쓰지 않게 함 */
class PillStyle : Record {
  @Field val version: String = "1"
  @Field val height: Double = 29.0
  @Field val padX: Double = 8.0
  @Field val border: Double = 1.0
  @Field val fontSize: Double = 13.0
  @Field val fontName: String = "Pretendard-Black"
}

/** 마커 알약 그림을 그려 캐시 폴더에 PNG로 저장하는 모듈. 지도 SDK 마커에 file:// 경로로 넘김 */
class MarkerRendererModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("MarkerRenderer")

    // 알약 여러 개를 한 번에 그림. JS ↔ 네이티브 왕복을 줄이려고 묶어서 받음 (백그라운드 스레드에서 돎)
    AsyncFunction("renderPills") { specs: List<PillSpec>, style: PillStyle ->
      val density = context.resources.displayMetrics.density
      val directory = prepareDirectory(style.version, density)
      val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = loadTypeface(style.fontName)
        textSize = (style.fontSize * density).toFloat()
        // 숫자마다 폭이 달라 1/1과 4/4 알약 길이가 달라지지 않게, 0~9를 같은 폭 글리프로 바꿈
        fontFeatureSettings = "'tnum'"
      }
      // 숫자 0의 위 끝이 기준선에서 얼마나 위인지(px). bounds.top은 기준선 위라 음수
      val digitBounds = Rect()
      paint.getTextBounds("0", 0, 1, digitBounds)
      val digitTop = -digitBounds.top.toFloat()

      specs.map { spec ->
        val file = File(directory, "${spec.key}.png")
        val textWidth = paint.measureText(spec.text)
        // 폭은 pt로 반올림해 iOS · 구운 그림과 같은 규칙으로 맞춤
        val width = (textWidth / density + (style.padX + style.border) * 2).roundToInt().toDouble()
        val height = style.height

        // 같은 이름 파일이 이미 있으면(앞서 그렸거나 지난 실행에서 그림) 다시 그리지 않고 크기만 돌려줌
        if (!file.exists()) {
          val bitmap = Bitmap.createBitmap(
            ceil(width * density).toInt(),
            ceil(height * density).toInt(),
            Bitmap.Config.ARGB_8888,
          )
          val canvas = Canvas(bitmap)
          drawPill(canvas, spec, style, density, bitmap.width.toFloat(), bitmap.height.toFloat())
          paint.color = parseColor(spec.textColor)
          // 숫자 0의 위 끝 ~ 기준선을 알약 세로 가운데에 맞춤 (generate-marker-images.py와 같은 기준)
          val baseline = (bitmap.height + digitTop) / 2f
          val left = (bitmap.width - textWidth) / 2f
          canvas.drawText(spec.text, left, baseline, paint)
          // 다른 호출과 겹쳐도 반쯤 쓴 파일을 읽지 않게 임시 파일에 쓴 뒤 이름을 바꿈
          val temp = File(directory, "${spec.key}.png.tmp")
          val isWritten = try {
            FileOutputStream(temp).use { out -> bitmap.compress(Bitmap.CompressFormat.PNG, 100, out) }
          } finally {
            bitmap.recycle()
          }
          // 저장 공간이 모자라 쓰기나 이름 바꾸기가 실패하면 깨진 파일을 남기지 않고 실패로 알림 (JS는 그 묶음을 빈 알약 + 캡션으로 둠)
          if (!isWritten || !temp.renameTo(file)) {
            temp.delete()
            throw IOException("마커 알약을 저장하지 못함: ${file.name}")
          }
        }
        mapOf(
          "key" to spec.key,
          "uri" to file.toUri().toString(),
          "width" to width,
          "height" to height,
        )
      }
    }
  }

  /** 캐시 폴더 cache/marker-pills/<version>@<배율>x를 만들고, 다른 버전 폴더는 지움 */
  private fun prepareDirectory(version: String, density: Float): File {
    val root = File(context.cacheDir, "marker-pills")
    val name = "$version@${density}x"
    val directory = File(root, name)
    // 처음이면 폴더를 만들고, 그때만 예전 버전 폴더를 정리함
    if (!directory.exists()) {
      directory.mkdirs()
      root.listFiles()?.filter { it.name != name }?.forEach { it.deleteRecursively() }
    }
    return directory
  }

  /** 앱 assets/fonts의 글꼴을 이름으로 찾음 (expo-font 플러그인이 넣어 둠). 없으면 기본 굵은 글꼴 */
  private fun loadTypeface(name: String): Typeface {
    return try {
      ReactFontManager.getInstance().getTypeface(name, Typeface.NORMAL, context.assets)
    } catch (error: Exception) {
      Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
  }

  /** 흰 알약 위에 테두리만큼 안쪽으로 색 알약을 겹쳐 그림 (크기는 px) */
  private fun drawPill(canvas: Canvas, spec: PillSpec, style: PillStyle, density: Float, width: Float, height: Float) {
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    val outer = RectF(0f, 0f, width, height)
    paint.color = Color.WHITE
    canvas.drawRoundRect(outer, height / 2f, height / 2f, paint)
    val inset = (style.border * density).toFloat()
    val inner = RectF(inset, inset, width - inset, height - inset)
    paint.color = parseColor(spec.fill)
    canvas.drawRoundRect(inner, inner.height() / 2f, inner.height() / 2f, paint)
  }

  /** '#rrggbb' 글자를 색으로. 형식이 틀리면 검정 */
  private fun parseColor(hex: String): Int {
    return try {
      Color.parseColor(hex)
    } catch (error: IllegalArgumentException) {
      Color.BLACK
    }
  }
}
