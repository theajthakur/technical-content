import { Bricolage_Grotesque, Instrument_Sans, Spline_Sans_Mono } from "next/font/google";

const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], display: "swap" });
const body = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"], display: "swap" });
const mono = Spline_Sans_Mono({ variable: "--font-spline", subsets: ["latin"], display: "swap" });

export const fontVariables = [display.variable, body.variable, mono.variable].join(" ");
