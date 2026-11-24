export default function HomePage() {
  return (
    <div className="flex flex-col min-h-screen p-4 pb-20">
      {/* Header */}
      <header className="flex items-center justify-between py-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">LangRoom</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">İngilizce Eğitim Platformu</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            ● P0 Temel Aktif
          </span>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 flex flex-col justify-center items-center text-center p-6 space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-primary-100 dark:bg-primary-950 flex items-center justify-center text-primary-600 dark:text-primary-400 text-2xl font-bold shadow-inner">
          LR
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Platform Hazırlanıyor
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xs">
          Mobil-öncelikli mimari, Speaking Club odaları, ders çağrısı ve oyun motoru entegre
          ediliyor.
        </p>
      </div>

      {/* Mobile Shell Navigation Mockup */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md md:max-w-2xl lg:max-w-4xl mx-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-6 py-2.5 flex justify-between items-center text-xs text-slate-600 dark:text-slate-400">
        <span className="font-semibold text-primary-600 dark:text-primary-400">Home</span>
        <span>Events</span>
        <span>Game Space</span>
        <span>Contact</span>
        <span>Profile</span>
      </nav>
    </div>
  );
}
