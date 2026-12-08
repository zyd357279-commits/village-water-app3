package com.villagewater.app.utils

import android.content.Context
import android.content.Intent
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import com.villagewater.app.data.model.Invoice
import com.villagewater.app.data.model.PaymentReceipt
import com.villagewater.app.data.model.Subscriber
import java.io.File

object PrintAndShareHelper {

    fun buildFormattedMessage(
        invoice: Invoice,
        receipt: PaymentReceipt? = null,
        subscriber: Subscriber? = null
    ): String {
        val remaining = invoice.totalAmount - invoice.paidAmount
        return buildString {
            appendLine("مشروع مياه القرية")
            appendLine("========================")
            appendLine("رقم الفاتورة: ${invoice.invoiceNumber}")
            appendLine("فترة الفوترة: ${invoice.billingMonth}")
            appendLine("تاريخ الإصدار: ${invoice.issuedAt}")
            appendLine("المشترك: ${invoice.subscriberName}")
            subscriber?.phone?.let { appendLine("رقم الجوال: $it") }
            appendLine("رقم العداد: ${invoice.meterNumber}")
            appendLine("------------------------")
            appendLine("القراءة السابقة: ${invoice.previousReading}")
            appendLine("القراءة الحالية: ${invoice.currentReading}")
            appendLine("الوحدات المستهلكة: ${invoice.consumedUnits} وحدة")
            appendLine("المعادلة: (${invoice.consumedUnits} × ${invoice.unitPriceSnapshot.toInt()}) + ${invoice.monthlySubscriptionSnapshot.toInt()}")
            appendLine("إجمالي الفاتورة: ${invoice.totalAmount.toInt()} ريال")
            appendLine("المبلغ المدفوع: ${invoice.paidAmount.toInt()} ريال")
            appendLine("المتبقي: ${remaining.toInt()} ريال")
            appendLine("حالة السداد: ${invoice.status.arabicLabel}")
            appendLine("المرجع المحاسبي: ${invoice.referenceId}")
            if (receipt != null) {
                appendLine("------------------------")
                appendLine("سند قبض رقم: ${receipt.receiptNumber}")
                appendLine("المبلغ المقبوض: ${receipt.amount.toInt()} ريال")
                appendLine("طريقة الدفع: ${receipt.paymentMethod.arabicLabel}")
                appendLine("مرجع السند: ${receipt.referenceId}")
            }
            appendLine("========================")
            appendLine("شكرًا لتعاونكم")
        }
    }

    fun buildPrintableHtml(
        invoice: Invoice,
        receipt: PaymentReceipt? = null,
        subscriber: Subscriber? = null
    ): String {
        val remaining = invoice.totalAmount - invoice.paidAmount
        val receiptBlock = if (receipt != null) {
            """
            <div class="box">
              <h3>سند قبض مالي (${receipt.receiptNumber})</h3>
              <p><strong>المبلغ المقبوض:</strong> ${receipt.amount.toInt()} ريال</p>
              <p><strong>طريقة الدفع:</strong> ${receipt.paymentMethod.arabicLabel}</p>
              <p><strong>تاريخ القبض:</strong> ${receipt.collectedAt}</p>
              <p><strong>المرجع المحاسبي للسند:</strong> ${receipt.referenceId}</p>
            </div>
            """.trimIndent()
        } else ""

        return """
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <style>
            body { font-family: sans-serif; padding: 24px; color: #0f172a; direction: rtl; }
            h1 { margin: 0 0 4px 0; font-size: 20px; text-align: center; }
            .sub { text-align: center; color: #475569; font-size: 12px; margin-bottom: 18px; }
            .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; margin-bottom: 12px; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px; }
            td { padding: 6px 4px; border-bottom: 1px solid #e2e8f0; }
            .total { font-weight: bold; font-size: 15px; }
          </style>
        </head>
        <body>
          <h1>مشروع مياه القرية</h1>
          <div class="sub">فاتورة استهلاك مياه ${if (receipt != null) "وسند قبض" else ""}</div>
          <div class="box">
            <p><strong>رقم الفاتورة:</strong> ${invoice.invoiceNumber} · <strong>المرجع:</strong> ${invoice.referenceId}</p>
            <p><strong>المشترك:</strong> ${invoice.subscriberName} · <strong>العداد:</strong> ${invoice.meterNumber}</p>
            ${subscriber?.phone?.let { "<p><strong>الجوال:</strong> $it</p>" } ?: ""}
            <p><strong>الفترة:</strong> ${invoice.billingMonth} · <strong>التاريخ:</strong> ${invoice.issuedAt}</p>
          </div>
          <div class="box">
            <table>
              <tr><td>القراءة السابقة</td><td>${invoice.previousReading}</td></tr>
              <tr><td>القراءة الحالية</td><td>${invoice.currentReading}</td></tr>
              <tr><td>الوحدات المستهلكة</td><td>${invoice.consumedUnits} وحدة</td></tr>
              <tr><td>قيمة الاستهلاك (${invoice.consumedUnits} × ${invoice.unitPriceSnapshot.toInt()})</td><td>${(invoice.consumedUnits * invoice.unitPriceSnapshot).toInt()} ريال</td></tr>
              <tr><td>الاشتراك الشهري الثابت</td><td>${invoice.monthlySubscriptionSnapshot.toInt()} ريال</td></tr>
              <tr class="total"><td>إجمالي الفاتورة</td><td>${invoice.totalAmount.toInt()} ريال</td></tr>
              <tr><td>المبلغ المدفوع</td><td>${invoice.paidAmount.toInt()} ريال</td></tr>
              <tr><td>المتبقي</td><td>${remaining.toInt()} ريال</td></tr>
            </table>
          </div>
          $receiptBlock
        </body>
        </html>
        """.trimIndent()
    }

    fun printInvoiceAndReceipt(
        context: Context,
        invoice: Invoice,
        receipt: PaymentReceipt? = null,
        subscriber: Subscriber? = null
    ) {
        val webView = WebView(context)
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                    ?: return
                val jobName = "مشروع_مياه_القرية_${invoice.invoiceNumber}"
                val printAdapter = view.createPrintDocumentAdapter(jobName)
                printManager.print(
                    jobName,
                    printAdapter,
                    PrintAttributes.Builder().build()
                )
            }
        }
        val html = buildPrintableHtml(invoice, receipt, subscriber)
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
    }

    fun shareAsMessage(
        context: Context,
        invoice: Invoice,
        receipt: PaymentReceipt? = null,
        subscriber: Subscriber? = null
    ) {
        val text = buildFormattedMessage(invoice, receipt, subscriber)
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "فاتورة ${invoice.invoiceNumber} — مشروع مياه القرية")
            putExtra(Intent.EXTRA_TEXT, text)
        }
        context.startActivity(Intent.createChooser(sendIntent, "مشاركة الفاتورة والسند"))
    }

    fun shareAsFile(
        context: Context,
        invoice: Invoice,
        receipt: PaymentReceipt? = null,
        subscriber: Subscriber? = null
    ) {
        val text = buildFormattedMessage(invoice, receipt, subscriber)
        val exportDir = File(context.cacheDir, "shared_invoices").apply { mkdirs() }
        val fileName = if (receipt != null) {
            "${invoice.invoiceNumber}_${receipt.receiptNumber}.txt"
        } else {
            "${invoice.invoiceNumber}.txt"
        }
        val file = File(exportDir, fileName).apply { writeText(text, Charsets.UTF_8) }
        val uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(sendIntent, "مشاركة ملف الفاتورة والسند"))
    }

    fun exportStatementCsv(
        context: Context,
        invoices: List<Invoice>,
        receipts: List<PaymentReceipt>
    ) {
        val csv = buildString {
            append("\uFEFF")
            appendLine("نوع السجل,الرقم,المشترك,الفترة/التاريخ,الإجمالي,المدفوع/المقبوض,حالة السداد/الطريقة,referenceId,syncStatus")
            invoices.forEach { inv ->
                appendLine("فاتورة,${inv.invoiceNumber},${inv.subscriberName},${inv.billingMonth},${inv.totalAmount},${inv.paidAmount},${inv.status.arabicLabel},${inv.referenceId},${inv.syncStatus.name}")
            }
            receipts.forEach { rcp ->
                appendLine("سند قبض,${rcp.receiptNumber},${rcp.subscriberName},${rcp.collectedAt},-,${rcp.amount},${rcp.paymentMethod.arabicLabel},${rcp.referenceId},${rcp.syncStatus.name}")
            }
        }
        val exportDir = File(context.cacheDir, "shared_invoices").apply { mkdirs() }
        val file = File(exportDir, "account_statement.csv").apply { writeText(csv, Charsets.UTF_8) }
        val uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/csv"
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(sendIntent, "تصدير كشف الحساب CSV"))
    }
}
