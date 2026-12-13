import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../services/api";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    
    try {
      await api.register(email, password, fullName);
      navigate("/login");
    } catch (err: any) {
      setError(err.message || "Failed to register");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #0072FF 0%, #002699 55%, #00145A 100%)' }}
    >
      {/* Subtle Grid Pattern */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          maskImage: 'radial-gradient(circle at 100% 100%, black 10%, transparent 60%)',
          WebkitMaskImage: 'radial-gradient(circle at 100% 100%, black 10%, transparent 60%)'
        }}
      />

      {/* Centered Split Card */}
      <div className="w-full max-w-[860px] flex flex-col md:flex-row rounded-2xl overflow-hidden shadow-[0_25px_60px_rgba(0,10,45,0.45)] relative z-10 bg-white">
        
        {/* LEFT HALF - Deep Navy Panel */}
        <div className="w-full md:w-[45%] bg-[#0a1332] p-10 flex flex-col justify-between relative overflow-hidden">
          {/* Diagonal Light Streaks */}
          <div className="absolute inset-0 opacity-40 pointer-events-none">
            <div className="absolute -top-20 -left-20 w-[150%] h-[150%] bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(50,100,255,0.15)_10px,rgba(50,100,255,0.15)_12px)] transform rotate-12" />
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500 rounded-full blur-[100px] opacity-30" />
          </div>

          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-16 text-white">
              <div className="w-8 h-8 rounded-full border-2 border-white flex items-center justify-center relative">
                <div className="absolute w-2 h-2 bg-white rounded-full -top-1 -right-1" />
              </div>
              <span className="text-sm font-bold tracking-wider">YOUR LOGO</span>
            </div>

            <h1 className="text-[42px] leading-[1.1] font-bold text-white mb-6 font-sans">
              Join Us,<br />get started!
            </h1>

            <p className="text-[13px] text-blue-200/80 leading-relaxed mb-8 max-w-[90%]">
              Create an account to access the live AI-powered consolidation scanner and premium analytics.
            </p>

            <button className="bg-white text-[#0a1332] text-[11px] font-bold px-6 py-2.5 rounded-full hover:bg-gray-100 transition shadow-lg">
              Learn more
            </button>
          </div>
        </div>

        {/* RIGHT HALF - White Form Panel */}
        <div className="w-full md:w-[55%] bg-white p-10 flex flex-col justify-center">
          <form onSubmit={handleSubmit} className="w-full max-w-[320px] mx-auto flex flex-col gap-4">
            
            {error && <div className="text-red-500 text-xs text-center font-medium bg-red-50 py-2 rounded">{error}</div>}

            {/* Full Name Input */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-blue-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full pl-10 pr-3 py-3 bg-[#f8f9fc] border border-gray-200 rounded-lg text-sm text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
              />
            </div>

            {/* Email Input */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-blue-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <input
                type="email"
                required
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-3 py-3 bg-[#f8f9fc] border border-gray-200 rounded-lg text-sm text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
              />
            </div>

            {/* Password Input */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-blue-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Password (min 8 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-3 py-3 bg-[#f8f9fc] border border-gray-200 rounded-lg text-sm text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-white border border-gray-200 text-[#0a1332] font-bold py-3 rounded-lg shadow-[0_2px_10px_rgba(0,0,0,0.05)] hover:bg-gray-50 transition-colors text-sm mt-2"
            >
              {loading ? "Registering..." : "Register"}
            </button>
          </form>

          {/* Log In Section */}
          <div className="w-full max-w-[320px] mx-auto mt-6 text-center">
            <p className="text-[11px] text-gray-500 mb-3">Already have an account?</p>
            <Link
              to="/login"
              className="block w-full bg-gradient-to-r from-[#2a52e5] to-[#0b1b5a] text-white font-bold py-3 rounded-lg shadow-md hover:opacity-90 transition-opacity text-sm"
            >
              Log in
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}