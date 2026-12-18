package com.example.momentra.data.api

import com.example.momentra.BuildConfig
import com.google.firebase.auth.FirebaseAuth
import com.google.gson.Gson
import kotlinx.coroutines.tasks.await
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.GET
import java.util.UUID
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

private object AuthTokenCache {
    private val tokenRef = AtomicReference<String?>(null)

    suspend fun get(forceRefresh: Boolean = false): String? {
        if (!forceRefresh) {
            tokenRef.get()?.let { return it }
        }
        val user = FirebaseAuth.getInstance().currentUser ?: run {
            clear()
            return null
        }
        val fresh = runCatching { user.getIdToken(forceRefresh).await().token }.getOrNull()
        tokenRef.set(fresh)
        return fresh
    }

    fun clear() {
        tokenRef.set(null)
    }
}

interface ApiService {
    @GET("v1/me")
    suspend fun getMe(): SuccessEnvelope<MeBootstrapDto>
}

object ApiClient {
    fun clearAuthToken() = AuthTokenCache.clear()

    suspend fun warmAuthToken() {
        AuthTokenCache.get()
    }

    private val authInterceptor = Interceptor { chain ->
        val token = kotlinx.coroutines.runBlocking { AuthTokenCache.get() }
        val request = chain.request().newBuilder().apply {
            if (!token.isNullOrBlank()) header("Authorization", "Bearer $token")
            header("Accept", "application/json")
            header("Content-Type", "application/json")
            header("X-Correlation-Id", UUID.randomUUID().toString())
        }.build()
        chain.proceed(request)
    }

    private val logging = HttpLoggingInterceptor().apply {
        level = HttpLoggingInterceptor.Level.BASIC
    }

    private val okHttp = OkHttpClient.Builder()
        .addInterceptor(authInterceptor)
        .addInterceptor(logging)
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()

    private val baseUrl = BuildConfig.API_BASE_URL.let { if (it.endsWith("/")) it else "$it/" }

    private val retrofit: Retrofit = Retrofit.Builder()
        .baseUrl(baseUrl)
        .client(okHttp)
        .addConverterFactory(GsonConverterFactory.create(Gson()))
        .build()

    val apiService: ApiService = retrofit.create(ApiService::class.java)

    val personalApi: PersonalApiService = retrofit.create(PersonalApiService::class.java)

    val groupApi: GroupApiService = retrofit.create(GroupApiService::class.java)

    val businessApi: BusinessApiService = retrofit.create(BusinessApiService::class.java)
}
