package com.villagewater.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.villagewater.app.data.model.AuthSession
import com.villagewater.app.data.model.PricingSettings
import com.villagewater.app.data.model.UserRole
import com.villagewater.app.data.repository.WaterRepository
import kotlinx.coroutines.launch

@Composable
fun UnifiedLoginScreen(
    repository: WaterRepository,
    pricing: PricingSettings,
    onLoginSuccess: (AuthSession) -> Unit
) {
    var selectedRole by remember { mutableStateOf(UserRole.ADMIN) }
    var username by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var subscriberName by remember { mutableStateOf("") }
    var subscriberPhone by remember { mutableStateOf("") }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "مشروع مياه القرية",
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = "تسجيل الدخول الموحد · سعر الوحدة ${pricing.unitPrice.toInt()} ريال · الاشتراك الشهري ${pricing.monthlySubscription.toInt()} ريال",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            UserRole.entries.forEach { role ->
                FilterChip(
                    selected = selectedRole == role,
                    onClick = {
                        selectedRole = role
                        errorMessage = null
                    },
                    label = { Text(role.arabicLabel) }
                )
            }
        }

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (selectedRole == UserRole.SUBSCRIBER) {
                    OutlinedTextField(
                        value = subscriberName,
                        onValueChange = { subscriberName = it },
                        label = { Text("اسم المشترك") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = subscriberPhone,
                        onValueChange = { subscriberPhone = it },
                        label = { Text("رقم الجوال") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    OutlinedTextField(
                        value = username,
                        onValueChange = { username = it },
                        label = { Text("اسم المستخدم") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("كلمة المرور") },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                errorMessage?.let { msg ->
                    Text(
                        text = msg,
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.bodySmall
                    )
                }

                Button(
                    onClick = {
                        scope.launch {
                            val result = if (selectedRole == UserRole.SUBSCRIBER) {
                                repository.authenticateSubscriber(subscriberName, subscriberPhone)
                            } else {
                                repository.authenticateStaff(selectedRole, username, password)
                            }
                            result
                                .onSuccess { onLoginSuccess(it) }
                                .onFailure { errorMessage = it.message }
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                ) {
                    Text("دخول كـ ${selectedRole.arabicLabel}")
                }
            }
        }

        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "حسابات تجريبية سريعة:",
            style = MaterialTheme.typography.labelLarge
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedButton(onClick = {
                selectedRole = UserRole.ADMIN
                username = "admin"
                password = "123456"
            }) { Text("المشرف") }
            OutlinedButton(onClick = {
                selectedRole = UserRole.ACCOUNTANT
                username = "accountant"
                password = "123456"
            }) { Text("المحاسب") }
            OutlinedButton(onClick = {
                selectedRole = UserRole.COLLECTOR
                username = "collector"
                password = "123456"
            }) { Text("المحصّل") }
            OutlinedButton(onClick = {
                selectedRole = UserRole.SUBSCRIBER
                subscriberName = "عبدالله محمد السالم"
                subscriberPhone = "0501234567"
            }) { Text("المشترك") }
        }
    }
}
