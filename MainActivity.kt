package com.villagewater.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import com.villagewater.app.data.model.AuthSession
import com.villagewater.app.data.model.PricingSettings
import com.villagewater.app.data.model.UserRole
import com.villagewater.app.data.repository.InMemoryWaterRepository
import com.villagewater.app.data.repository.WaterRepository
import com.villagewater.app.ui.screens.AccountantDashboardScreen
import com.villagewater.app.ui.screens.AdminDashboardScreen
import com.villagewater.app.ui.screens.CollectorDashboardScreen
import com.villagewater.app.ui.screens.SubscriberPortalScreen
import com.villagewater.app.ui.screens.UnifiedLoginScreen

class MainActivity : ComponentActivity() {
    private val repository: WaterRepository = InMemoryWaterRepository()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                MaterialTheme {
                    Surface {
                        var session by remember { mutableStateOf<AuthSession?>(null) }
                        val pricing by repository.pricingSettings.collectAsState(initial = PricingSettings())
                        val staffUsers by repository.staffUsers.collectAsState(initial = emptyList())
                        val subscribers by repository.subscribers.collectAsState(initial = emptyList())
                        val invoices by repository.invoices.collectAsState(initial = emptyList())
                        val receipts by repository.receipts.collectAsState(initial = emptyList())
                        val regulations by repository.regulations.collectAsState(initial = emptyList())
                        val pumpSchedules by repository.pumpSchedules.collectAsState(initial = emptyList())

                        when (val current = session) {
                            null -> UnifiedLoginScreen(
                                repository = repository,
                                pricing = pricing,
                                onLoginSuccess = { session = it }
                            )
                            is AuthSession.StaffSession -> {
                                when (current.staff.role) {
                                    UserRole.ADMIN -> AdminDashboardScreen(
                                        staff = current.staff,
                                        pricing = pricing,
                                        staffUsers = staffUsers,
                                        subscribers = subscribers,
                                        invoices = invoices,
                                        receipts = receipts,
                                        regulations = regulations,
                                        pumpSchedules = pumpSchedules,
                                        repository = repository,
                                        onLogout = { session = null }
                                    )
                                    UserRole.ACCOUNTANT -> AccountantDashboardScreen(
                                        staff = current.staff,
                                        pricing = pricing,
                                        invoices = invoices,
                                        receipts = receipts,
                                        repository = repository,
                                        onLogout = { session = null }
                                    )
                                    UserRole.COLLECTOR -> CollectorDashboardScreen(
                                        staff = current.staff,
                                        subscribers = subscribers,
                                        invoices = invoices,
                                        receipts = receipts,
                                        pricing = pricing,
                                        repository = repository,
                                        onLogout = { session = null }
                                    )
                                    UserRole.SUBSCRIBER -> Unit
                                }
                            }
                            is AuthSession.SubscriberSession -> SubscriberPortalScreen(
                                subscriber = current.subscriber,
                                pricing = pricing,
                                invoices = invoices,
                                receipts = receipts,
                                regulations = regulations,
                                pumpSchedules = pumpSchedules,
                                onLogout = { session = null }
                            )
                        }
                    }
                }
            }
        }
    }
}
