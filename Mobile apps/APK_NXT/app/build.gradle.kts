import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.google.services)
}

val localProperties = Properties()
val localPropertiesFile = rootProject.file("local.properties")
if (localPropertiesFile.exists()) {
    localProperties.load(localPropertiesFile.inputStream())
}
// Default production HTTPS. Isolated DEBUG local testing uses Gradle property
// -PmomentraLocalApiBaseUrl=http://127.0.0.1:3000/ and does not change this default.
val apiBaseUrl = localProperties.getProperty("API_BASE_URL", "https://api.momentra.tech/")
val localDebugApiBaseUrl = (project.findProperty("momentraLocalApiBaseUrl") as String?)?.trim().orEmpty()
val debugApiBaseUrl = if (localDebugApiBaseUrl.isNotEmpty()) localDebugApiBaseUrl else apiBaseUrl
if (!apiBaseUrl.startsWith("https://")) {
    throw GradleException("API_BASE_URL must remain HTTPS. Isolated local HTTP is DEBUG-only via -PmomentraLocalApiBaseUrl.")
}
if (localDebugApiBaseUrl.isNotEmpty()) {
    val localOk = Regex("^(https://[^\\s]+|http://(127\\.0\\.0\\.1|localhost|10\\.0\\.2\\.2)(:\\d+)?(/.*)?)\$")
        .matches(localDebugApiBaseUrl)
    if (!localOk) {
        throw GradleException("momentraLocalApiBaseUrl is DEBUG-only and must be loopback HTTP or HTTPS.")
    }
}
val googleWebClientId = localProperties.getProperty(
    "GOOGLE_WEB_CLIENT_ID",
    "315259659778-vhau66jfi22k27rc8lbgueo3os92knrl.apps.googleusercontent.com",
)
val sentryDsn = localProperties.getProperty("SENTRY_DSN", "")
// Sign in with Apple on Android (Firebase OAuthProvider "apple.com" web flow). Off until the
// Apple Services ID + key are configured in Firebase — see docs/legal/APPLE_SIGNIN_ANDROID.md.
val appleSignInEnabled = localProperties.getProperty("APPLE_SIGNIN_ENABLED", "false").trim().toBoolean()

android {
    namespace = "com.example.momentra"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.example.momentra"
        minSdk = 24
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0-nr01"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        buildConfigField("String", "API_BASE_URL", "\"$apiBaseUrl\"")
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"$googleWebClientId\"")
        buildConfigField("String", "SENTRY_DSN", "\"$sentryDsn\"")
        buildConfigField("boolean", "APPLE_SIGNIN_ENABLED", appleSignInEnabled.toString())
    }

    // Shared debug keystore so Google Sign-In SHA fingerprints stay stable across machines
    // (same keystore as legacy apk; package remains com.example.momentra for side-by-side).
    signingConfigs {
        create("momentraDebug") {
            storeFile = rootProject.file("keystore/momentra-debug.jks")
            storePassword = "momentra-debug"
            keyAlias = "momentra-debug"
            keyPassword = "momentra-debug"
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("momentraDebug")
            buildConfigField("String", "API_BASE_URL", "\"$debugApiBaseUrl\"")
        }
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
            buildConfigField("String", "API_BASE_URL", "\"$apiBaseUrl\"")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlin {
        compilerOptions {
            jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
        }
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

tasks.configureEach {
    if (name == "assembleRelease" || name == "bundleRelease" || name.startsWith("compileRelease")) {
        doFirst {
            if (!apiBaseUrl.trim().startsWith("https://")) {
                throw GradleException("Release API_BASE_URL must use https. Got: $apiBaseUrl")
            }
        }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.material)

    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    debugImplementation(libs.androidx.compose.ui.tooling)

    implementation(platform(libs.firebase.bom))
    implementation(libs.firebase.auth)
    implementation(libs.androidx.credentials)
    implementation(libs.androidx.credentials.play.services.auth)
    implementation(libs.googleid)

    implementation(libs.retrofit)
    implementation(libs.retrofit.converter.gson)
    implementation(libs.okhttp)
    implementation(libs.okhttp.logging)
    implementation(libs.gson)
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.9.0")
    implementation("androidx.compose.material:material-icons-extended")

    testImplementation(libs.junit)
    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.espresso.core)
}
