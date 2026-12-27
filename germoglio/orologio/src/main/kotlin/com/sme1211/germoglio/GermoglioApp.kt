package com.sme1211.germoglio

import android.app.Application
import com.sme1211.germoglio.data.Home

class GermoglioApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Home.init(this)
    }
}
