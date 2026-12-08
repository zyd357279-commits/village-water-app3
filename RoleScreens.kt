package com.villagewater.app.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.villagewater.app.data.model.Invoice
import com.villagewater.app.data.model.PaymentMethod
import com.villagewater.app.data.model.PaymentReceipt
import com.villagewater.app.data.model.PricingSettings
import com.villagewater.app.data.model.ProjectRegulationItem
import com.villagewater.app.data.model.PumpScheduleItem
import com.villagewater.app.data.model.StaffUser
import com.villagewater.app.data.model.Subscriber
import com.villagewater.app.data.model.SyncStatus
import com.villagewater.app.data.model.UserRole
import com.villagewater.app.data.repository.WaterRepository
import com.villagewater.app.utils.PrintAndShareHelper
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RoleTopBar(title: String, subtitle: String, onLogout: () -> Unit) {
    TopAppBar(
        title = {
            Column {
                Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text(subtitle, style = MaterialTheme.typography.bodySmall)
            }
        },
        actions = {
            TextButton(onClick = onLogout) { Text("خروج") }
        }
    )
}

@Composable
fun AdminDashboardScreen(
    staff: StaffUser,
    pricing: PricingSettings,
    staffUsers: List<StaffUser>,
    subscribers: List<Subscriber>,
    invoices: List<Invoice>,
    receipts: List<PaymentReceipt>,
    regulations: List<ProjectRegulationItem>,
    pumpSchedules: List<PumpScheduleItem>,
    repository: WaterRepository,
    onLogout: () -> Unit
) {
    var activeTab by remember { mutableStateOf("SETTINGS") }
    var appName by remember(pricing) { mutableStateOf(pricing.appName) }
    var unitPrice by remember(pricing) { mutableStateOf(pricing.unitPrice.toInt().toString()) }
    var monthlySub by remember(pricing) { mutableStateOf(pricing.monthlySubscription.toInt().toString()) }
    var complaintsPhone by remember(pricing) { mutableStateOf(pricing.complaintsPhone) }
    var externalDbUrl by remember(pricing) { mutableStateOf(pricing.externalDbUrl) }
    var accountingApiUrl by remember(pricing) { mutableStateOf(pricing.accountingApiUrl) }
    var newRegTitle by remember { mutableStateOf("") }
    var newRegDesc by remember { mutableStateOf("") }
    var newSchSector by remember { mutableStateOf("") }
    var newSchDays by remember { mutableStateOf("") }
    var newSchHours by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    Scaffold(
        topBar = { RoleTopBar("لوحة المشرف", "${pricing.appName} · ${staff.fullName}", onLogout) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FilterChip(selected = activeTab == "SETTINGS", onClick = { activeTab = "SETTINGS" }, label = { Text("الإعدادات") })
                    FilterChip(selected = activeTab == "STAFF", onClick = { activeTab = "STAFF" }, label = { Text("الموظفون") })
                    FilterChip(selected = activeTab == "SUBS", onClick = { activeTab = "SUBS" }, label = { Text("المشتركون") })
                    FilterChip(selected = activeTab == "REGS", onClick = { activeTab = "REGS" }, label = { Text("اللائحة") })
                    FilterChip(selected = activeTab == "SCHED", onClick = { activeTab = "SCHED" }, label = { Text("التشغيل") })
                }
            }

            if (activeTab == "SETTINGS") {
                item {
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("إعدادات التطبيق والربط الخارجي", fontWeight = FontWeight.Bold)
                            OutlinedTextField(value = appName, onValueChange = { appName = it }, label = { Text("اسم التطبيق") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = unitPrice, onValueChange = { unitPrice = it }, label = { Text("سعر الوحدة (ريال)") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = monthlySub, onValueChange = { monthlySub = it }, label = { Text("الاشتراك الشهري (ريال)") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = complaintsPhone, onValueChange = { complaintsPhone = it }, label = { Text("رقم الشكاوى") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = externalDbUrl, onValueChange = { externalDbUrl = it }, label = { Text("رابط قاعدة البيانات الخارجية") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = accountingApiUrl, onValueChange = { accountingApiUrl = it }, label = { Text("رابط النظام المحاسبي") }, modifier = Modifier.fillMaxWidth())
                            Button(onClick = {
                                scope.launch {
                                    repository.updateAppSettings(
                                        pricing.copy(
                                            appName = appName,
                                            unitPrice = unitPrice.toDoubleOrNull() ?: 500.0,
                                            monthlySubscription = monthlySub.toDoubleOrNull() ?: 200.0,
                                            complaintsPhone = complaintsPhone,
                                            externalDbUrl = externalDbUrl,
                                            accountingApiUrl = accountingApiUrl
                                        )
                                    )
                                }
                            }) { Text("حفظ جميع الإعدادات") }
                        }
                    }
                }
            }

            if (activeTab == "STAFF") {
                items(staffUsers) { member ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column {
                                Text("${member.fullName} (${member.role.arabicLabel})", fontWeight = FontWeight.SemiBold)
                                Text("${member.username} · ${if (member.isActive) "مفعّل" else "موقوف"}", style = MaterialTheme.typography.bodySmall)
                            }
                            if (member.id != staff.id) {
                                OutlinedButton(onClick = {
                                    scope.launch { repository.toggleStaffActive(member.id) }
                                }) { Text(if (member.isActive) "إيقاف" else "تفعيل") }
                            }
                        }
                    }
                }
            }

            if (activeTab == "SUBS") {
                items(subscribers) { sub ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("${sub.name} · ${sub.meterNumber}", fontWeight = FontWeight.SemiBold)
                            Text("${sub.phone} · ${sub.neighborhood} · قراءة العداد: ${sub.previousReading}", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }

            if (activeTab == "REGS") {
                item {
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(value = newRegTitle, onValueChange = { newRegTitle = it }, label = { Text("عنوان البند") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = newRegDesc, onValueChange = { newRegDesc = it }, label = { Text("نص البند") }, modifier = Modifier.fillMaxWidth())
                            Button(onClick = {
                                if (newRegTitle.isNotBlank() && newRegDesc.isNotBlank()) {
                                    scope.launch {
                                        repository.addRegulation(newRegTitle, newRegDesc)
                                        newRegTitle = ""
                                        newRegDesc = ""
                                    }
                                }
                            }) { Text("إضافة بند للائحة") }
                        }
                    }
                }
                items(regulations) { reg ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Row(modifier = Modifier.fillMaxWidth().padding(14.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("${reg.order}. ${reg.title}", fontWeight = FontWeight.Bold)
                                Text(reg.description, style = MaterialTheme.typography.bodySmall)
                            }
                            TextButton(onClick = { scope.launch { repository.deleteRegulation(reg.id) } }) { Text("حذف") }
                        }
                    }
                }
            }

            if (activeTab == "SCHED") {
                item {
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(value = newSchSector, onValueChange = { newSchSector = it }, label = { Text("المنطقة / القطاع") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = newSchDays, onValueChange = { newSchDays = it }, label = { Text("أيام الضخ") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = newSchHours, onValueChange = { newSchHours = it }, label = { Text("ساعات الضخ") }, modifier = Modifier.fillMaxWidth())
                            Button(onClick = {
                                if (newSchSector.isNotBlank() && newSchDays.isNotBlank() && newSchHours.isNotBlank()) {
                                    scope.launch {
                                        repository.addPumpSchedule(newSchSector, newSchDays, newSchHours, "")
                                        newSchSector = ""
                                        newSchDays = ""
                                        newSchHours = ""
                                    }
                                }
                            }) { Text("إضافة قطاع للتشغيل") }
                        }
                    }
                }
                items(pumpSchedules) { sch ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Row(modifier = Modifier.fillMaxWidth().padding(14.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(sch.sector, fontWeight = FontWeight.Bold)
                                Text("${sch.days} · ${sch.hours}", style = MaterialTheme.typography.bodySmall)
                            }
                            TextButton(onClick = { scope.launch { repository.deletePumpSchedule(sch.id) } }) { Text("حذف") }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AccountantDashboardScreen(
    staff: StaffUser,
    pricing: PricingSettings,
    invoices: List<Invoice>,
    receipts: List<PaymentReceipt>,
    repository: WaterRepository,
    onLogout: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var syncFilter by remember { mutableStateOf<SyncStatus?>(null) }
    var paymentStatusFilter by remember { mutableStateOf<com.villagewater.app.data.model.InvoiceStatus?>(null) }
    var monthQuery by remember { mutableStateOf("") }
    var syncFeedback by remember { mutableStateOf<String?>(null) }

    val totalBilled = invoices.sumOf { it.totalAmount }
    val totalCollected = receipts.sumOf { it.amount }
    val totalRemaining = totalBilled - invoices.sumOf { it.paidAmount }

    val filteredInvoices = invoices.filter { inv ->
        (syncFilter == null || inv.syncStatus == syncFilter) &&
            (paymentStatusFilter == null || inv.status == paymentStatusFilter) &&
            (monthQuery.isBlank() || inv.billingMonth.contains(monthQuery.trim()))
    }
    val filteredReceipts = receipts.filter { rcp ->
        (syncFilter == null || rcp.syncStatus == syncFilter)
    }

    Scaffold(
        topBar = { RoleTopBar("شاشة المحاسب", staff.fullName, onLogout) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("الملخص المالي", fontWeight = FontWeight.Bold)
                        Text("إجمالي الفواتير الصادرة: ${totalBilled.toInt()} ريال")
                        Text("إجمالي المحصّل بالسندات: ${totalCollected.toInt()} ريال")
                        Text("إجمالي المتبقي عند المشتركين: ${totalRemaining.toInt()} ريال")
                    }
                }
            }

            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = monthQuery,
                        onValueChange = { monthQuery = it },
                        label = { Text("فلترة حسب الفترة الشهرية (مثال: نوفمبر 2026)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        FilterChip(selected = syncFilter == null, onClick = { syncFilter = null }, label = { Text("الكل") })
                        FilterChip(selected = syncFilter == SyncStatus.SYNCED, onClick = { syncFilter = SyncStatus.SYNCED }, label = { Text("SYNCED") })
                        FilterChip(selected = syncFilter == SyncStatus.PENDING, onClick = { syncFilter = SyncStatus.PENDING }, label = { Text("PENDING") })
                        FilterChip(selected = syncFilter == SyncStatus.FAILED, onClick = { syncFilter = SyncStatus.FAILED }, label = { Text("FAILED") })
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            scope.launch {
                                val res = repository.syncPendingWithAccountingApi(pricing.accountingApiUrl)
                                syncFeedback = res.message
                            }
                        }) { Text("ترحيل / مزامنة JSON") }
                        OutlinedButton(onClick = {
                            PrintAndShareHelper.exportStatementCsv(context, filteredInvoices, filteredReceipts)
                        }) { Text("تصدير CSV") }
                    }
                    syncFeedback?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                }
            }

            items(filteredInvoices) { inv ->
                val remaining = inv.totalAmount - inv.paidAmount
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("${inv.invoiceNumber} · ${inv.subscriberName}", fontWeight = FontWeight.Bold)
                        Text("${inv.billingMonth} · المتبقي: ${remaining.toInt()} ريال · ${inv.referenceId} (${inv.syncStatus.name})")
                        if (remaining > 0) {
                            Button(onClick = {
                                scope.launch {
                                    repository.recordPaymentReceipt(
                                        invoiceId = inv.id,
                                        amount = remaining,
                                        paymentMethod = PaymentMethod.CASH,
                                        collectedByName = staff.fullName
                                    )
                                }
                            }) { Text("إصدار سند قبض بكامل المتبقي") }
                        }
                    }
                }
            }
            items(filteredReceipts) { rcp ->
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text("${rcp.receiptNumber} · ${rcp.amount.toInt()} ريال", fontWeight = FontWeight.SemiBold)
                        Text("المرجع: ${rcp.referenceId} · ${rcp.syncStatus.name}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }
}

@Composable
fun CollectorDashboardScreen(
    staff: StaffUser,
    subscribers: List<Subscriber>,
    invoices: List<Invoice>,
    receipts: List<PaymentReceipt>,
    pricing: PricingSettings,
    repository: WaterRepository,
    onLogout: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var searchQuery by remember { mutableStateOf("") }
    var selectedSub by remember(subscribers) {
        mutableStateOf(subscribers.firstOrNull())
    }
    var newReading by remember { mutableStateOf("") }
    var paymentMode by remember { mutableStateOf("NONE") } // NONE, FULL, PARTIAL
    var partialAmount by remember { mutableStateOf("") }
    var lastIssuedPair by remember { mutableStateOf<Pair<Invoice, PaymentReceipt?>?>(null) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    val filteredSubscribers = remember(subscribers, searchQuery) {
        val q = searchQuery.trim()
        if (q.isEmpty()) subscribers
        else subscribers.filter {
            it.name.contains(q) ||
                it.meterNumber.contains(q, ignoreCase = true) ||
                it.phone.contains(q)
        }
    }

    Scaffold(
        topBar = { RoleTopBar("شاشة محصّل العدادات", staff.fullName, onLogout) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    label = { Text("ابحث بالاسم أو رقم العداد أو رقم الجوال") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            selectedSub?.let { sub ->
                item {
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text("${sub.name} · ${sub.meterNumber}", fontWeight = FontWeight.Bold)
                            Text("الجوال: ${sub.phone} · القراءة السابقة: ${sub.previousReading}")

                            OutlinedTextField(
                                value = newReading,
                                onValueChange = {
                                    newReading = it
                                    errorMessage = null
                                },
                                label = { Text("القراءة الحالية للعداد") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )

                            val parsed = newReading.toIntOrNull()
                            val units = if (parsed != null && parsed >= sub.previousReading) {
                                parsed - sub.previousReading
                            } else null
                            val expectedTotal = units?.let { pricing.calculateInvoiceTotal(it) }

                            if (units != null && expectedTotal != null) {
                                Text(
                                    text = "الوحدات: $units · الإجمالي: ${expectedTotal.toInt()} ريال",
                                    fontWeight = FontWeight.SemiBold
                                )
                            }

                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(
                                    selected = paymentMode == "NONE",
                                    onClick = { paymentMode = "NONE" },
                                    label = { Text("فاتورة فقط") }
                                )
                                FilterChip(
                                    selected = paymentMode == "FULL",
                                    onClick = { paymentMode = "FULL" },
                                    label = { Text("سداد كامل") }
                                )
                                FilterChip(
                                    selected = paymentMode == "PARTIAL",
                                    onClick = { paymentMode = "PARTIAL" },
                                    label = { Text("سداد جزئي") }
                                )
                            }

                            if (paymentMode == "PARTIAL") {
                                OutlinedTextField(
                                    value = partialAmount,
                                    onValueChange = { partialAmount = it },
                                    label = { Text("المبلغ المدفوع جزئيًا (ريال)") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }

                            errorMessage?.let {
                                Text(it, color = MaterialTheme.colorScheme.error)
                            }

                            Button(
                                onClick = {
                                    val reading = newReading.toIntOrNull()
                                    if (reading == null || reading < sub.previousReading) {
                                        errorMessage = "يرجى إدخال قراءة حالية صحيحة أكبر أو تساوي السابقة."
                                        return@Button
                                    }
                                    scope.launch {
                                        val invResult = repository.submitMeterReadingAndCreateInvoice(
                                            sub.id, reading, "ديسمبر 2026"
                                        )
                                        invResult.onSuccess { inv ->
                                            var createdRcp: PaymentReceipt? = null
                                            if (paymentMode == "FULL" || paymentMode == "PARTIAL") {
                                                val payAmt = if (paymentMode == "FULL") inv.totalAmount else (partialAmount.toDoubleOrNull() ?: 0.0)
                                                if (payAmt > 0 && payAmt <= inv.totalAmount) {
                                                    repository.recordPaymentReceipt(
                                                        invoiceId = inv.id,
                                                        amount = payAmt,
                                                        paymentMethod = PaymentMethod.CASH,
                                                        collectedByName = staff.fullName
                                                    ).onSuccess { rcp -> createdRcp = rcp }
                                                }
                                            }
                                            val updatedInv = if (createdRcp != null) {
                                                inv.copy(paidAmount = createdRcp!!.amount)
                                            } else inv
                                            lastIssuedPair = Pair(updatedInv, createdRcp)
                                            newReading = ""
                                            partialAmount = ""
                                            paymentMode = "NONE"
                                        }.onFailure { err ->
                                            errorMessage = err.message
                                        }
                                    }
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("إصدار الفاتورة وحفظ القراءة")
                            }
                        }
                    }
                }
            }

            lastIssuedPair?.let { (inv, rcp) ->
                item {
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text("تم إصدار ${inv.invoiceNumber}" + (rcp?.let { " · ${it.receiptNumber}" } ?: ""), fontWeight = FontWeight.Bold)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(onClick = {
                                    PrintAndShareHelper.printInvoiceAndReceipt(context, inv, rcp, selectedSub)
                                }) { Text("طباعة (Android Print)") }
                                OutlinedButton(onClick = {
                                    PrintAndShareHelper.shareAsMessage(context, inv, rcp, selectedSub)
                                }) { Text("مشاركة كرسالة") }
                                OutlinedButton(onClick = {
                                    PrintAndShareHelper.shareAsFile(context, inv, rcp, selectedSub)
                                }) { Text("ملف") }
                            }
                        }
                    }
                }
            }

            items(filteredSubscribers) { sub ->
                OutlinedButton(
                    onClick = {
                        selectedSub = sub
                        newReading = ""
                        errorMessage = null
                    },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("${sub.name} · ${sub.meterNumber} · ${sub.phone} · قراءة: ${sub.previousReading}")
                }
            }
        }
    }
}

@Composable
fun SubscriberPortalScreen(
    subscriber: Subscriber,
    pricing: PricingSettings,
    invoices: List<Invoice>,
    receipts: List<PaymentReceipt>,
    regulations: List<ProjectRegulationItem>,
    pumpSchedules: List<PumpScheduleItem>,
    onLogout: () -> Unit
) {
    val context = LocalContext.current
    var activeTab by remember { mutableStateOf("INVOICES") }
    val myInvoices = invoices.filter { it.subscriberId == subscriber.id }
    val myReceipts = receipts.filter { it.subscriberId == subscriber.id }
    val totalDue = myInvoices.sumOf { it.totalAmount - it.paidAmount }

    Scaffold(
        topBar = { RoleTopBar(pricing.appName, "${subscriber.name} · ${subscriber.meterNumber}", onLogout) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("المتبقي عليك: ${totalDue.toInt()} ريال", fontWeight = FontWeight.Bold)
                        Text("القطاع: ${subscriber.neighborhood} · رقم الشكاوى: ${pricing.complaintsPhone}")
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = {
                                val dialIntent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:${pricing.complaintsPhone}"))
                                context.startActivity(dialIntent)
                            }) { Text("اتصال مباشر") }
                            OutlinedButton(onClick = {
                                val digits = pricing.complaintsPhone.filter { it.isDigit() }
                                val intl = if (digits.startsWith("05")) "966${digits.drop(1)}" else digits
                                val waIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$intl"))
                                context.startActivity(waIntent)
                            }) { Text("رسالة واتساب") }
                        }
                    }
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FilterChip(selected = activeTab == "INVOICES", onClick = { activeTab = "INVOICES" }, label = { Text("فواتيري") })
                    FilterChip(selected = activeTab == "RECEIPTS", onClick = { activeTab = "RECEIPTS" }, label = { Text("سنداتي") })
                    FilterChip(selected = activeTab == "REGS", onClick = { activeTab = "REGS" }, label = { Text("اللائحة") })
                    FilterChip(selected = activeTab == "SCHED", onClick = { activeTab = "SCHED" }, label = { Text("التشغيل") })
                }
            }

            if (activeTab == "INVOICES") {
                items(myInvoices) { inv ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Text("${inv.invoiceNumber} · ${inv.billingMonth} · ${inv.totalAmount.toInt()} ريال", fontWeight = FontWeight.SemiBold)
                            Text("${inv.status.arabicLabel} · المرجع: ${inv.referenceId} · ${inv.syncStatus.arabicLabel}", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }

            if (activeTab == "RECEIPTS") {
                items(myReceipts) { rcp ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Text("${rcp.receiptNumber} · ${rcp.amount.toInt()} ريال", fontWeight = FontWeight.SemiBold)
                            Text("المرجع: ${rcp.referenceId} · ${rcp.syncStatus.arabicLabel}", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }

            if (activeTab == "REGS") {
                items(regulations) { reg ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Text("${reg.order}. ${reg.title}", fontWeight = FontWeight.Bold)
                            Text(reg.description, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }

            if (activeTab == "SCHED") {
                items(pumpSchedules) { sch ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Text(sch.sector, fontWeight = FontWeight.Bold)
                            Text("${sch.days} · ${sch.hours}", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
        }
    }
}
