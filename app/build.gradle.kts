plugins {
    id("com.android.application")
}

val appVersionName = (project.findProperty("appVersionName") as String?) ?: "1.1.2"
val appVersionCode = ((project.findProperty("appVersionCode") as String?) ?: "1.1.2").toInt()

android {
    namespace = "com.aswany.bsbs"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.aswany.bsbs"
        minSdk = 24
        targetSdk = 34
        versionCode = appVersionCode
        versionName = appVersionName
    }

    signingConfigs {
        create("release") {
            storeFile = file("bsbs.jks")
            storePassword = "bsbsgame"
            keyAlias = "bsbs"
            keyPassword = "bsbsgame"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
        debug {
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}
