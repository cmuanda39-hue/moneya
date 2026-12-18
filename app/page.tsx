
const features = [
  {
    title: "Suivez vos revenus",
    description:
      "Enregistrez vos entrées d'argent et gardez une vision claire de vos revenus.",
    icon: "↗",
  },
  {
    title: "Maîtrisez vos dépenses",
    description:
      "Notez chaque dépense et comprenez précisément où va votre argent.",
    icon: "↘",
  },
  {
    title: "Consultez vos rapports",
    description:
      "Suivez vos résultats par semaine et par mois, avec des rapports exportables en PDF.",
    icon: "▤",
  },
];

const accountTypes = [
  {
    title: "Personnel",
    description:
      "Pour gérer uniquement votre argent personnel, vos revenus, vos dépenses et votre épargne.",
  },
  {
    title: "Entreprise",
    description:
      "Pour suivre les finances de votre entreprise, ses recettes, ses dépenses et ses résultats.",
  },
  {
    title: "Personnel / Entreprise",
    description:
      "Pour gérer vos finances personnelles et ajouter vos activités professionnelles dans un même espace.",
    featured: true,
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#080B09] text-white">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 md:px-10">
        <a href="/" className="text-2xl font-bold tracking-tight">
          MONEYA<span className="text-[#20A477]">.</span>
        </a>

        <nav className="hidden items-center gap-8 text-sm text-zinc-400 md:flex">
          <a href="#fonctionnalites" className="hover:text-white">Fonctionnalités</a>
          <a href="#comptes" className="hover:text-white">Types de comptes</a>
          <a href="#apropos" className="hover:text-white">À propos</a>
        </nav>

        <div className="flex items-center gap-3">
          <a href="/login" className="text-sm text-zinc-300 hover:text-white">
            Connexion
          </a>
          <a
            href="/register"
            className="rounded-lg bg-[#16865D] px-4 py-2.5 text-sm font-semibold hover:bg-[#11734F]"
          >
            Créer un compte
          </a>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 pb-24 pt-20 md:px-10 md:pt-28">
        <div className="max-w-3xl">
          <p className="mb-6 text-sm font-medium tracking-wide text-[#45B88B]">
            UNE GESTION FINANCIÈRE PLUS CLAIRE
          </p>

          <h1 className="text-5xl font-semibold leading-tight tracking-tight md:text-7xl">
            Votre argent,
            <br />
            votre sécurité.
          </h1>

          <p className="mt-7 max-w-2xl text-lg leading-8 text-zinc-400">
            Moneya vous aide à organiser vos revenus, maîtriser vos dépenses
            et suivre votre situation financière, personnellement ou en entreprise.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a
              href="/register"
              className="rounded-lg bg-[#16865D] px-7 py-3.5 text-center font-semibold hover:bg-[#11734F]"
            >
              Commencer avec Moneya
            </a>
            <a
              href="#fonctionnalites"
              className="rounded-lg border border-zinc-700 px-7 py-3.5 text-center font-medium hover:bg-zinc-900"
            >
              Découvrir Moneya
            </a>
          </div>
        </div>

        <div className="mt-20 grid gap-4 border-t border-zinc-800 pt-8 sm:grid-cols-3">
          <div>
            <p className="text-sm text-zinc-500">01</p>
            <p className="mt-2 font-medium">Enregistrer</p>
            <p className="mt-1 text-sm text-zinc-400">Chaque entrée et sortie d'argent.</p>
          </div>
          <div>
            <p className="text-sm text-zinc-500">02</p>
            <p className="mt-2 font-medium">Comprendre</p>
            <p className="mt-1 text-sm text-zinc-400">Votre situation financière.</p>
          </div>
          <div>
            <p className="text-sm text-zinc-500">03</p>
            <p className="mt-2 font-medium">Progresser</p>
            <p className="mt-1 text-sm text-zinc-400">Avec des rapports et un meilleur suivi.</p>
          </div>
        </div>
      </section>

      <section id="fonctionnalites" className="border-t border-zinc-800 bg-[#0C100E]">
        <div className="mx-auto max-w-7xl px-6 py-20 md:px-10">
          <p className="text-sm font-medium text-[#45B88B]">FONCTIONNALITÉS</p>
          <h2 className="mt-3 text-3xl font-semibold md:text-4xl">
            Gardez le contrôle de vos finances.
          </h2>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.title}
                className="rounded-xl border border-zinc-800 bg-[#101512] p-7"
              >
                <div className="mb-6 text-2xl text-[#45B88B]">{feature.icon}</div>
                <h3 className="text-xl font-semibold">{feature.title}</h3>
                <p className="mt-3 text-sm leading-7 text-zinc-400">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="comptes" className="mx-auto max-w-7xl px-6 py-20 md:px-10">
        <p className="text-sm font-medium text-[#45B88B]">VOTRE ESPACE</p>
        <h2 className="mt-3 text-3xl font-semibold md:text-4xl">
          Un compte adapté à votre activité.
        </h2>
        <p className="mt-4 max-w-2xl leading-7 text-zinc-400">
          Choisissez votre type de compte lors de votre inscription.
          Chaque utilisateur dispose d'un seul compte Moneya.
        </p>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {accountTypes.map((account) => (
            <article
              key={account.title}
              className={`rounded-xl border p-7 ${
                account.featured
                  ? "border-[#16865D] bg-[#101B15]"
                  : "border-zinc-800 bg-[#0C100E]"
              }`}
            >
              <h3 className="text-xl font-semibold">{account.title}</h3>
              <p className="mt-4 text-sm leading-7 text-zinc-400">
                {account.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section id="apropos" className="border-t border-zinc-800 bg-[#0C100E]">
        <div className="mx-auto max-w-7xl px-6 py-20 text-center md:px-10">
          <h2 className="text-3xl font-semibold">
            Prenez de meilleures décisions financières.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl leading-7 text-zinc-400">
            Moneya est un outil de suivi et d'organisation de vos finances.
            Votre argent reste sur vos propres comptes et moyens de paiement.
          </p>
          <a
            href="/register"
            className="mt-8 inline-block rounded-lg bg-[#16865D] px-7 py-3.5 font-semibold hover:bg-[#11734F]"
          >
            Créer mon compte
          </a>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-8 text-sm text-zinc-500 md:flex-row md:justify-between md:px-10">
        <span>© 2026 MONEYA. Tous droits réservés.</span>
        <span>Votre argent, votre sécurité.</span>
      </footer>
    </main>
  );
}
