"use client";

import { useEffect, useState } from "react";

type WeatherInfo = {
  city: string;
  temperature: number;
  description: string;
  emoji: string;
};

function getGreeting(hour: number) {
  if (hour >= 5 && hour < 12) return "Bonjour";
  if (hour >= 12 && hour < 18) return "Bon après-midi";
  if (hour >= 18 && hour < 23) return "Bonsoir";
  return "Bonne nuit";
}

function getWeatherDescription(code: number) {
  if (code === 0) return { description: "Le ciel est dégagé", emoji: "☀️" };
  if (code <= 3) return { description: "Le ciel est partiellement nuageux", emoji: "🌤️" };
  if (code === 45 || code === 48) return { description: "Le brouillard est présent", emoji: "🌫️" };
  if (code >= 51 && code <= 57) return { description: "Quelques bruines sont possibles", emoji: "🌦️" };
  if (code >= 61 && code <= 67) return { description: "La pluie est au rendez-vous", emoji: "🌧️" };
  if (code >= 71 && code <= 77) return { description: "Des chutes de neige sont signalées", emoji: "❄️" };
  if (code >= 80 && code <= 82) return { description: "Des averses sont possibles", emoji: "🌧️" };
  if (code >= 85 && code <= 86) return { description: "Des averses de neige sont possibles", emoji: "🌨️" };
  if (code >= 95) return { description: "Un orage est signalé", emoji: "⛈️" };
  return { description: "Conditions météorologiques variables", emoji: "🌤️" };
}

export default function SmartGreeting({ name }: { name: string }) {
  const [now, setNow] = useState<Date | null>(null);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);

  // Horloge locale actualisée automatiquement.
  useEffect(() => {
    const updateClock = () => setNow(new Date());
    updateClock();

    const interval = window.setInterval(updateClock, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  // Localisation et météo réelles, uniquement avec l'autorisation du navigateur.
  useEffect(() => {
    let cancelled = false;

    if (!("geolocation" in navigator)) {
      setWeatherLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        try {
          const weatherUrl =
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}` +
            `&longitude=${longitude}&current=temperature_2m,weather_code&timezone=auto`;

          const weatherResponse = await fetch(weatherUrl);
          if (!weatherResponse.ok) throw new Error("Météo indisponible");

          const weatherData = await weatherResponse.json();
          const current = weatherData.current;

          if (
            typeof current?.temperature_2m !== "number" ||
            typeof current?.weather_code !== "number"
          ) {
            throw new Error("Données météo invalides");
          }

          let city = "Votre région";

          try {
            const locationResponse = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
            );

            if (locationResponse.ok) {
              const locationData = await locationResponse.json();
              const address = locationData.address || {};
              city =
                address.city ||
                address.town ||
                address.village ||
                address.municipality ||
                address.county ||
                city;
            }
          } catch {
            // La météo reste utilisable même si le nom de la ville est indisponible.
          }

          const condition = getWeatherDescription(current.weather_code);

          if (!cancelled) {
            setWeather({
              city,
              temperature: Math.round(current.temperature_2m),
              description: condition.description,
              emoji: condition.emoji,
            });
          }
        } catch {
          if (!cancelled) setWeather(null);
        } finally {
          if (!cancelled) setWeatherLoading(false);
        }
      },
      () => {
        if (!cancelled) setWeatherLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 20_000,
        maximumAge: 0,
      }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  const hour = now?.getHours() ?? 12;
  const greeting = getGreeting(hour);

  const time = now
    ? now.toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  let weatherMessage = "";

  if (weather) {
    if (hour >= 23 || hour < 5) {
      weatherMessage = "Prenez soin de vous et profitez d'une nuit paisible.";
    } else if (weather.description.includes("orage")) {
      weatherMessage = "Pensez à rester prudent pendant vos déplacements.";
    } else if (weather.description.includes("pluie") || weather.description.includes("averses")) {
      weatherMessage = "Pensez à prendre vos précautions lors de vos déplacements.";
    } else if (weather.temperature >= 33) {
      weatherMessage = "Il fait chaud aujourd'hui. Pensez à bien vous hydrater.";
    } else if (weather.description.includes("dégagé")) {
      weatherMessage = "Nous vous souhaitons une excellente journée.";
    } else {
      weatherMessage = "Nous vous souhaitons une agréable journée.";
    }
  }

  return (
    <section className="mb-8" aria-live="polite">
      <p className="text-xl text-gray-500 sm:text-2xl">
        {greeting},
      </p>

      <h2 className="mt-1 break-words text-4xl font-bold leading-tight text-[#173D30] sm:text-5xl">
        {name} <span className="text-[#F5A000">!</span>
      </h2>

      <p className="mt-3 text-sm text-gray-500">
        Voici un aperçu de votre situation financière.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600">
        {time && (
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true">🕒</span>
            {time}
          </span>
        )}

        {weatherLoading && (
          <span className="text-gray-400">
            Recherche de la météo locale…
          </span>
        )}

        {weather && (
          <>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true">📍</span>
              {weather.city}
            </span>

            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true">{weather.emoji}</span>
              <strong className="font-semibold text-[#173D30]">
                {weather.temperature} °C
              </strong>
              {weather.description}
            </span>
          </>
        )}

        {!weatherLoading && !weather && (
          <span className="text-gray-400">
            Météo locale non disponible
          </span>
        )}
      </div>

      {weather && (
        <p className="mt-2 text-sm text-gray-500">
          {weatherMessage}
        </p>
      )}
    </section>
  );
}
