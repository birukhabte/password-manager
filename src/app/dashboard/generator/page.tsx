"use client";

import { useState, useCallback } from "react";
import { RefreshCw, Copy, Check, Wand2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  generateMultiplePasswords,
  evaluatePasswordStrength,
  type PasswordGeneratorOptions,
} from "@/lib/crypto/password-generator";
import { useVault } from "@/context/vault-context";

const DEFAULT_OPTIONS: PasswordGeneratorOptions = {
  length: 20,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: true,
};

export default function PasswordGeneratorPage() {
  const { copySensitive } = useVault();
  const [options, setOptions] = useState<PasswordGeneratorOptions>(DEFAULT_OPTIONS);
  const [count, setCount] = useState(1);
  const [passwords, setPasswords] = useState<string[]>(() =>
    generateMultiplePasswords(DEFAULT_OPTIONS, 1)
  );
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const regenerateWith = useCallback(
    (nextOptions: PasswordGeneratorOptions, nextCount: number) => {
      try {
        setPasswords(generateMultiplePasswords(nextOptions, nextCount));
      } catch {
        setPasswords([]);
      }
    },
    []
  );

  const generate = () => regenerateWith(options, count);

  const handleCopy = async (pwd: string, idx: number) => {
    await copySensitive(pwd);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const primaryStrength = evaluatePasswordStrength(passwords[0] ?? "");

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
          Password Generator
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Generated locally using CSPRNG (Web Crypto API) with unbiased rejection sampling.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle>Generated Output</CardTitle>
              <CardDescription>
                {primaryStrength.label} • {primaryStrength.entropyBits} bits of entropy
              </CardDescription>
            </div>
            <Button onClick={generate}>
              <RefreshCw className="h-4 w-4" />
              Regenerate
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {passwords.map((pwd, idx) => (
            <div
              key={`${idx}-${pwd.slice(0, 6)}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-[#263449] bg-[#0B1120] px-4 py-3"
            >
              <span className="font-mono text-sm sm:text-base text-[#22D3EE] break-all select-all">
                {pwd}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleCopy(pwd, idx)}
              >
                {copiedIndex === idx ? (
                  <Check className="h-4 w-4 text-[#22C55E]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copiedIndex === idx ? "Copied" : "Copy"}
              </Button>
            </div>
          ))}

          <div className="h-1.5 w-full rounded-full bg-[#1E293B] overflow-hidden mt-2">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${((primaryStrength.score + 1) / 5) * 100}%`,
                backgroundColor: primaryStrength.color,
              }}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wand2 className="h-4 w-4 text-[#3B82F6]" />
            Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Password Length</Label>
                <span className="font-mono text-sm font-semibold text-[#3B82F6]">
                  {options.length}
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                value={options.length}
                onChange={(e) => {
                  const next = { ...options, length: Number(e.target.value) };
                  setOptions(next);
                  regenerateWith(next, count);
                }}
                className="w-full accent-[#3B82F6] cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Batch Count</Label>
                <span className="font-mono text-sm font-semibold text-[#06B6D4]">
                  {count}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={count}
                onChange={(e) => {
                  const nextCount = Number(e.target.value);
                  setCount(nextCount);
                  regenerateWith(options, nextCount);
                }}
                className="w-full accent-[#06B6D4] cursor-pointer"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { key: "uppercase", label: "Uppercase (A–Z)" },
              { key: "lowercase", label: "Lowercase (a–z)" },
              { key: "numbers", label: "Numbers (0–9)" },
              { key: "symbols", label: "Special (!@#$...)" },
              { key: "excludeAmbiguous", label: "Exclude Ambiguous (0, O, l, 1)" },
            ].map((item) => {
              const checked = options[item.key as keyof PasswordGeneratorOptions] as boolean;
              return (
                <label
                  key={item.key}
                  className="flex items-center gap-3 rounded-lg border border-[#263449] bg-[#0B1120] p-3 cursor-pointer hover:border-[#3B82F6]/40"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = { ...options, [item.key]: e.target.checked };
                      if (
                        !next.uppercase &&
                        !next.lowercase &&
                        !next.numbers &&
                        !next.symbols
                      ) {
                        return;
                      }
                      setOptions(next);
                      regenerateWith(next, count);
                    }}
                    className="h-4 w-4 accent-[#3B82F6]"
                  />
                  <span className="text-sm text-[#F8FAFC]">{item.label}</span>
                </label>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
            <span>
              Clipboard contents automatically clear after your configured timeout.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

