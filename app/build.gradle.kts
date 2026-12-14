plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.ksp)
}

android {
    namespace = "com.nexus.knowledge"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.nexus.knowledge"
        minSdk = 26
        targetSdk = 36
        // En GitHub Actions se toman del número de ejecución; en local, 1 / 1.0.0.
        versionCode = System.getenv("VERSION_CODE")?.toIntOrNull() ?: 1
        versionName = System.getenv("VERSION_NAME") ?: "1.0.0"
    }

    // Firma propia opcional (secretos de GitHub): permite instalar cada versión encima de la
    // anterior sin desinstalar ni perder las notas.
    val keystorePath = System.getenv("NEXUS_KEYSTORE_PATH")
    if (!keystorePath.isNullOrBlank()) {
        signingConfigs {
            create("release") {
                storeFile = file(keystorePath)
                storePassword = System.getenv("NEXUS_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("NEXUS_KEY_ALIAS")
                keyPassword = System.getenv("NEXUS_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (!keystorePath.isNullOrBlank()) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
        freeCompilerArgs += listOf(
            "-opt-in=androidx.compose.material3.ExperimentalMaterial3Api",
            "-opt-in=androidx.compose.foundation.layout.ExperimentalLayoutApi",
        )
    }
    buildFeatures {
        compose = true
    }
    // Pestaña «Asistente»: el chatbot web de /chatbot-logistica se empaqueta como asset.
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/chatbotAssets"))
}

// Copia solo los archivos que usa la página (no las pruebas ni el README) a assets/chatbot/.
val copyChatbotAssets by tasks.registering(Copy::class) {
    from(rootProject.file("chatbot-logistica")) {
        include("index.html", "bot.js", "knowledge.js")
    }
    into(layout.buildDirectory.dir("generated/chatbotAssets/chatbot"))
}
tasks.named("preBuild") { dependsOn(copyChatbotAssets) }

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.material.icons.core)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)
    debugImplementation(libs.androidx.ui.tooling)

    testImplementation(libs.junit)
}
