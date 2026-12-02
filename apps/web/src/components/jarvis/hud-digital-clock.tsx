"use client";

import React, { useEffect, useState } from "react";

interface Props {
  assistantName?: string;
  isSleeping?: boolean;
}

export default function HudDigitalClock({
  assistantName = "LYRA",
  isSleeping = false
}: Props) {
  const [timeStr, setTimeStr] = useState({
    hours: "--",
    minutes: "--",
    seconds: "--"
  });
  const [greeting, setGreeting] = useState("Welcome,");
  const [dateStr, setDateStr] = useState("Loading live date...");
  const [weatherInfo, setWeatherInfo] = useState({
    city: "Rangpur",
    tempC: 21,
    icon: "⛅"
  });

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const h = String(now.getHours()).padStart(2, "0");
      const m = String(now.getMinutes()).padStart(2, "0");
      const s = String(now.getSeconds()).padStart(2, "0");
      setTimeStr({ hours: h, minutes: m, seconds: s });

      const hourNum = now.getHours();
      if (hourNum >= 5 && hourNum < 12) {
        setGreeting("Good morning,");
      } else if (hourNum >= 12 && hourNum < 17) {
        setGreeting("Good afternoon,");
      } else if (hourNum >= 17 && hourNum < 22) {
        setGreeting("Good evening,");
      } else {
        setGreeting("Good night,");
      }

      const options: Intl.DateTimeFormatOptions = {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      };
      setDateStr(now.toLocaleDateString("en-US", options));
    };

    const fetchWeather = () => {
      fetch("/api/world/weather?city=Rangpur&lang=en")
        .then((res) => res.json())
        .then((json) => {
          if (json?.success && json.data) {
            setWeatherInfo({
              city: json.data.city || "Rangpur",
              tempC: typeof json.data.temperatureC === "number" ? json.data.temperatureC : 21,
              icon: json.data.icon || "⛅"
            });
          }
        })
        .catch(() => {});
    };

    updateTime();
    fetchWeather();
    const timer = setInterval(updateTime, 1000);
    const weatherTimer = setInterval(fetchWeather, 15 * 60 * 1000);

    return () => {
      clearInterval(timer);
      clearInterval(weatherTimer);
    };
  }, []);

  return (
    <div
      suppressHydrationWarning
      className="flex flex-col items-center justify-center text-center select-none pt-1"
    >
      {/* 1. Large Digital Clock */}
      <div
        suppressHydrationWarning
        className="flex items-baseline justify-center font-mono font-black tracking-tight text-white drop-shadow-[0_0_40px_rgba(34,197,94,0.35)]"
      >
        <span suppressHydrationWarning className="text-4xl sm:text-5xl lg:text-[3.5rem] leading-none text-white font-extrabold tracking-tight">
          {timeStr.hours}:{timeStr.minutes}
        </span>
        <span suppressHydrationWarning className="ml-1 text-2xl sm:text-3xl lg:text-[2.2rem] leading-none text-emerald-400 font-black">
          :{timeStr.seconds}
        </span>
      </div>

      {/* 2. Subtitle */}
      <div suppressHydrationWarning className="mt-1 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium text-gray-200">
        <span suppressHydrationWarning>{greeting}</span>
        <span className="text-emerald-400 font-bold">Sir.</span>
        <span>
          {isSleeping
            ? `${assistantName} resting (say 'Hey ${assistantName}').`
            : `${assistantName} at your service.`}
        </span>
      </div>

      {/* 3. Live Date & Real-Time Weather */}
      <div suppressHydrationWarning className="mt-0.5 flex items-center justify-center gap-1.5 text-[11px] text-gray-400 font-mono">
        <span suppressHydrationWarning>{dateStr}</span>
        <span>•</span>
        <div className="flex items-center gap-1 text-gray-300">
          <span>
            {weatherInfo.city} {weatherInfo.tempC}°C
          </span>
          <span className="text-amber-300 text-xs">{weatherInfo.icon}</span>
        </div>
      </div>
    </div>
  );
}
