export default function Home() {
  return (
    <main className="min-h-screen bg-[#0A0A0A] text-white font-sans">
      <nav className="flex justify-between items-center px-6 md:px-12 py-5 max-w-7xl mx-auto">
        <div className="text-2xl font-black tracking-tight">MONEYA<span className="text-[#D4FF3F]">.</span></div>
        <div className="hidden md:flex gap-8 text-sm text-zinc-400">
          <a href="#services">Services</a>
          <a href="#tarifs">Tarifs</a>
          <a href="#avis">Avis</a>
        </div>
        <a href="https://wa.me/243000000000" className="bg-[#D4FF3F] text-black px-5 py-2.5 rounded-full font-bold text-sm">WhatsApp</a>
      </nav>

      <section className="max-w-7xl mx-auto px-6 md:px-12 pt-16 md:pt-24 pb-20 text-center">
        <div className="inline-block bg-zinc-900 border border-zinc-800 px-4 py-1.5 rounded-full text-xs text-zinc-300 mb-6">● Disponible à Kinshasa • 7j/7</div>
        <h1 className="text-5xl md:text-7xl font-black leading-[0.95] tracking-tight">
          Ton argent,<br/> <span className="text-[#D4FF3F]">plus simple.</span><br/> Plus rapide.
        </h1>
        <p className="text-zinc-400 text-lg md:text-xl max-w-2xl mx-auto mt-6">
          MONEYA c&apos;est le transfert, le paiement et la gestion de ton argent en 1 minute, depuis ton téléphone. Sans file, sans stress.
        </p>
        <div className="flex flex-col md:flex-row gap-3 justify-center mt-9">
          <a href="https://wa.me/243000000000" className="bg-[#D4FF3F] text-black px-8 py-4 rounded-full font-bold">Commencer sur WhatsApp →</a>
          <a href="#tarifs" className="bg-white text-black px-8 py-4 rounded-full font-bold">Voir les tarifs</a>
        </div>
        <p className="text-xs text-zinc-500 mt-4">Aucune carte bancaire requise • Mobile Money accepté</p>
      </section>

      <section id="services" className="max-w-7xl mx-auto px-6 md:px-12 pb-20 grid md:grid-cols-3 gap-4">
        {[
          { t: "Transfert Instantané", d: "Envoie à Kinshasa, Lubumbashi, Goma en 30 secondes. Le destinataire reçoit une notification directe." },
          { t: "Paiement Mobile Money", d: "Paye avec Orange Money, Airtel Money, M-Pesa. Pas besoin de compte bancaire." },
          { t: "Suivi en temps réel", d: "Tu vois exactement où est ton argent, à chaque étape. Zéro surprise." },
        ].map((s) => (
          <div key={s.t} className="bg-zinc-900 border border-zinc-800 p-7 rounded-3xl">
            <h3 className="font-bold text-xl mb-2">{s.t}</h3>
            <p className="text-zinc-400 text-sm leading-relaxed">{s.d}</p>
          </div>
        ))}
      </section>

      <section id="tarifs" className="max-w-7xl mx-auto px-6 md:px-12 pb-20">
        <h2 className="text-3xl md:text-4xl font-black text-center mb-10">Des tarifs clairs. Pas de frais cachés.</h2>
        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-zinc-900 border border-zinc-800 p-7 rounded-3xl">
            <p className="text-zinc-400 text-sm">START</p><p className="text-3xl font-black my-3">0 CDF</p><p className="text-zinc-400 text-sm">Pour tester • Transfert jusqu&apos;à 50.000 CDF</p>
          </div>
          <div className="bg-[#D4FF3F] text-black p-7 rounded-3xl">
            <p className="text-sm font-bold">POPULAIRE • PRO</p><p className="text-3xl font-black my-3">1.9% / transfert</p><p className="text-sm">Transferts illimités • Priorité WhatsApp • Historique complet</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 p-7 rounded-3xl">
            <p className="text-zinc-400 text-sm">BUSINESS</p><p className="text-3xl font-black my-3">Sur devis</p><p className="text-zinc-400 text-sm">Pour boutiques, shops, restaurants • Paiements en masse</p>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-800 py-8 text-center text-zinc-500 text-sm">
        © 2026 MONEYA • Kinshasa, RDC • Fait avec ❤️ à Kinshasa
      </footer>
    </main>
  );
}