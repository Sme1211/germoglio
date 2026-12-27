plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

/** Il gioco dentro l'app: le stesse pagine del giardino di casa, con app/casa.js al posto del server. */
abstract class GameAssets : DefaultTask() {
    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val game: DirectoryProperty

    @get:OutputDirectory
    abstract val out: DirectoryProperty

    @TaskAction
    fun run() {
        val from = game.get().asFile
        val to = out.get().asFile.resolve("gioco")
        out.get().asFile.deleteRecursively()
        // Gli stessi file di giochi-server/app/pacchetto.mjs, che prepara l'app per PC.
        val onlyServer = setOf("anteprima.html", "app.webmanifest", "casa.js")
        from.resolve("web").listFiles()!!.filter { it.isFile && it.name !in onlyServer }.forEach { it.copyTo(to.resolve(it.name)) }
        from.resolve("comune").listFiles()!!.filter { it.isFile }.forEach { it.copyTo(to.resolve("comune/${it.name}")) }
        from.resolve("app/casa.js").copyTo(to.resolve("casa.js"))
        from.resolve("app/scambi.js").copyTo(to.resolve("scambi-app.js"))
        from.resolve("app/polso.js").copyTo(to.resolve("polso-app.js"))
        from.resolve("app/richiami.js").copyTo(to.resolve("richiami-app.js"))
        for (page in listOf("tasca.html", "tasca.js")) from.resolve("app/$page").copyTo(to.resolve(page))
        val number = Regex("""numero: (\d+)""").find(from.resolve("web/novita.js").readText())!!.groupValues[1]
        to.resolve("versione.json").writeText("""{"numero":$number}""")
    }
}

val gameAssets = tasks.register<GameAssets>("gioco") {
    game.set(rootProject.layout.projectDirectory.dir("../giochi-server"))
}

// Solo per la prova sull'emulatore: -Pprova=http://10.0.2.2:8081/ prende gli aggiornamenti da lì e apre la pagina agli strumenti di controllo.
val trial = providers.gradleProperty("prova").isPresent
// Da dove arrivano le versioni nuove. Vuoto: l'app non le cerca.
val updates = providers.gradleProperty("prova").getOrElse("https://github.com/Sme1211/germoglio/releases/")
// Il postino degli scambi via Internet (giochi-server/postino): vuoto finché non è pubblicato. Nella prova sta sul computer.
val post = if (trial) "http://10.0.2.2:8082/" else providers.fileContents(rootProject.layout.projectDirectory.file("../giochi-server/postino/indirizzo.txt")).asText.get().trim()

android {
    namespace = "com.sme1211.germoglio.telefono"
    compileSdk = 36

    defaultConfig {
        // Stesso nome dell'app dell'orologio: sono la stessa app su due schermi diversi.
        applicationId = "com.sme1211.germoglio"
        minSdk = 26
        targetSdk = 35
        versionCode = 19
        versionName = "1.1.0"
        buildConfigField("String", "AGGIORNAMENTI", "\"$updates\"")
        buildConfigField("String", "POSTA", "\"$post\"")
        buildConfigField("boolean", "PROVA", "$trial")
        resValue("bool", "prova", "$trial")
        // Le previsioni e la ricerca dei paesi: Open-Meteo, senza chiave.
        buildConfigField("String", "METEO", if (trial) "\"http://10.0.2.2:8084\"" else "\"https://api.open-meteo.com\"")
        buildConfigField("String", "LUOGHI", if (trial) "\"http://10.0.2.2:8084\"" else "\"https://geocoding-api.open-meteo.com\"")
    }

    // Icona, nome e regole di rete sono gli stessi dell'orologio.
    sourceSets["main"].res.srcDirs("src/main/res", "../orologio/src/main/res")

    signingConfigs {
        // Per le prove, la stessa chiave dell'orologio: telefono e orologio si parlano solo se la firma è uguale.
        getByName("debug") {
            storeFile = file("../orologio/debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
        // La firma vera, per gli APK che si installano: sta su un solo PC, mai nel repository.
        System.getenv("FIRMA_FILE")?.let { chiave ->
            create("vera") {
                storeFile = file(chiave)
                storeType = "pkcs12"
                storePassword = System.getenv("FIRMA_PASSWORD")
                keyAlias = "germoglio"
                keyPassword = System.getenv("FIRMA_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("vera")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }

    lint {
        checkReleaseBuilds = false
    }
}

androidComponents {
    onVariants { it.sources.assets?.addGeneratedSourceDirectory(gameAssets, GameAssets::out) }
}

dependencies {
    implementation(project(":core"))
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.work:work-runtime-ktx:2.10.0")
    // Per l'orologio: messaggi via Bluetooth, consegnati dai servizi di Google.
    implementation("com.google.android.gms:play-services-wearable:19.0.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
