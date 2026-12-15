package com.example.momentra.data.repository

import com.example.momentra.data.api.ApiClient
import com.example.momentra.data.api.ApiService
import com.example.momentra.data.api.BootstrapIdentity
import com.example.momentra.data.api.toIdentity
import retrofit2.HttpException
import java.io.IOException

class MeRepository(
    private val api: ApiService = ApiClient.apiService,
) {
    suspend fun getBootstrap(): Result<BootstrapIdentity> = runCatching {
        api.getMe().data.toIdentity()
    }.recoverCatching { e ->
        throw when (e) {
            is HttpException -> IOException("BOOTSTRAP_HTTP_${e.code()}: ${e.message()}")
            is IOException -> IOException("NETWORK_UNAVAILABLE: ${e.message}")
            else -> e
        }
    }
}
