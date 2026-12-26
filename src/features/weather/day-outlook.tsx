import { Suspense } from "react";
import { adviceLine } from "./advice";
import { dayOutlook, type PlotForecast } from "./forecast";
import { OutlookIcon } from "./icons";

type Props = { forecasts: Promise<PlotForecast[]>; date: string; plotIds: string[] };

// พยากรณ์ของวันหนึ่งบนการ์ดเขียว ขึ้นตามมาเองเมื่อโหลดเสร็จ หน้าหลักจึงเปิดได้เลยไม่ต้องรอเว็บพยากรณ์อากาศ
export const DayOutlook = (props: Props) => <p className="flex min-h-7 items-center gap-2"><Suspense><Loaded {...props} /></Suspense></p>;

async function Loaded({ forecasts, date, plotIds }: Props) {
  const outlook = dayOutlook(await forecasts, date, plotIds);
  return outlook && <><OutlookIcon level={outlook.level} size={24} className="text-accent" />{adviceLine(outlook)}</>;
}
