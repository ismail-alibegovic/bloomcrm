"use client";

import React from "react";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { AppLocale } from "@/config/brand";
import { formatNumber } from "@/lib/i18n/format";

export interface RevenueBarPoint {
  label: string;
  revenue: number;
  paid: number;
  isHighlight: boolean;
  pillLabel: string;
}

export default function RevenueBarChart({
  data,
  currency,
  locale,
  billedTotalLabel,
}: {
  data: RevenueBarPoint[];
  currency: string;
  locale: AppLocale;
  billedTotalLabel: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} barSize={32} margin={{ top: 26, right: 6, left: 0, bottom: 0 }}>
        <XAxis dataKey="label" axisLine={false} tickLine={false} fontSize={12} stroke="#697064" />
        <YAxis axisLine={false} tickLine={false} fontSize={11} width={40} stroke="#697064" />
        <RechartsTooltip
          contentStyle={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #DFE3D8",
            borderRadius: "12px",
            fontSize: "12px",
          }}
          formatter={(val: unknown) => [
            `${formatNumber(Number(val ?? 0), locale)} ${currency}`,
            billedTotalLabel,
          ]}
        />
        <Bar dataKey="revenue" radius={[12, 12, 12, 12]} isAnimationActive={false}>
          {data.map((entry, idx) => (
            <Cell
              key={`cell-${idx}`}
              fill={entry.isHighlight ? "#65744D" : "#DCE3CD"}
            />
          ))}
          <LabelList
            dataKey="pillLabel"
            content={(props: { x?: unknown; y?: unknown; width?: unknown; index?: number }) => {
              const idx = props.index ?? -1;
              const entry = data[idx];
              if (!entry?.isHighlight) return null;
              const x = Number(props.x ?? 0);
              const y = Number(props.y ?? 0);
              const w = Number(props.width ?? 32);
              return (
                <g transform={`translate(${x + w / 2}, ${Math.max(14, y - 10)})`}>
                  <rect
                    x={-36}
                    y={-12}
                    width={72}
                    height={20}
                    rx={10}
                    fill="#65744D"
                  />
                  <text
                    x={0}
                    y={1}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={10}
                    fontWeight={600}
                  >
                    {entry.pillLabel}
                  </text>
                </g>
              );
            }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
