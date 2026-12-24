import { Suspense } from "react";
import { adviceLabel } from "./advice";
import { dayOutlook, type PlotForecast } from "./forecast";
import { OutlookIcon } from "./icons";

type Props = { forecasts: Promise<PlotForecast[]>; date: string; plotIds: string[]; dark?: boolean; words?: boolean; className: string };

// พยากรณ์ของวันหนึ่ง ขึ้นตามมาเองเมื่อโหลดเสร็จ หน้าหลักจึงเปิดได้เลยไม่ต้องรอเว็บพยากรณ์อากาศ
export const DayOutlook = (props: Props) => <Suspense><Loaded {...props} /></Suspense>;

async function Loaded({ forecasts, date, plotIds, dark, words, className }: Props) {
  const outlook = dayOutlook(await forecasts, date, plotIds);
  if (!outlook) return null;
  const label = adviceLabel[outlook.level];
  return (
    <span className={className}>
      <OutlookIcon level={outlook.level} dark={dark} />{words ? `${label} ฝน ` : <span className="sr-only">พยากรณ์ {label} ฝน</span>}{outlook.chance}%
    </span>
  );
}
