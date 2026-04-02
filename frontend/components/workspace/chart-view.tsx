"use client";

import dynamic from "next/dynamic";

const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });

export function ChartView({ option }: { option: Record<string, unknown> }) {
  return <ReactECharts option={option} style={{ height: 420, width: "100%" }} notMerge lazyUpdate />;
}
