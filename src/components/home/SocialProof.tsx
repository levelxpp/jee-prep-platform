"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./Button";

export const SocialProof: React.FC = () => {
  const router = useRouter();
  const [email, setEmail] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email) router.push(`/signup?email=${encodeURIComponent(email)}`);
  };

  return (
    <section id="waitlist" className="py-24" style={{ background: "linear-gradient(to bottom, #050818, #0F1426)" }}>
      <div className="max-w-4xl mx-auto px-4 text-center">
        <h2 className="text-4xl font-bold text-white mb-6">Join the Elite 1%</h2>
        <p className="text-gray-400 text-lg mb-10">
          Every paper, every analysis and the AI mentor are <span className="text-white font-bold">free</span>. Create your account and sit your first paper today.
        </p>
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row max-w-md mx-auto gap-4">
          <input
            type="email"
            placeholder="Enter your email address"
            className="flex-1 rounded-lg px-4 py-3 text-white focus:outline-none transition-colors bg-white/5 border border-white/10 focus:border-amber-500"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Button type="submit" size="lg" className="whitespace-nowrap">
            Secure My Spot
          </Button>
        </form>
        <p className="text-gray-600 text-xs mt-6">No spam. Just papers, ranks and progress.</p>
      </div>
    </section>
  );
};
