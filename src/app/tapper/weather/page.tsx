import type { Metadata } from "next";
import { WeatherView } from "@/features/weather/weather-view";

export const metadata: Metadata = { title: "พยากรณ์อากาศ" };

export default function WeatherPage() {
  return <WeatherView role="tapper" />;
}
