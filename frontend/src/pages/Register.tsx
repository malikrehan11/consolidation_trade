import { useState } from "react";
import { api } from "../services/api";
import { Link, useNavigate } from "react-router-dom";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.register(email, password, fullName);
      navigate("/login");
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="bg-panel border border-border p-8 rounded-lg w-96 shadow-xl">
        <h2 className="text-2xl font-bold mb-6 text-center">Create Account</h2>
        {error && <div className="text-down text-sm mb-4 text-center">{error}</div>}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input type="text" placeholder="Full Name" value={fullName} onChange={e => setFullName(e.target.value)} className="bg-black border border-border p-3 rounded text-white" />
          <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} className="bg-black border border-border p-3 rounded text-white" required />
          <input type="password" placeholder="Password (min 8 chars)" value={password} onChange={e => setPassword(e.target.value)} className="bg-black border border-border p-3 rounded text-white" required minLength={8} />
          <button type="submit" className="bg-up text-black font-bold p-3 rounded hover:bg-green-500 transition">Register</button>
        </form>
        <p className="text-muted text-sm mt-4 text-center">Already have an account? <Link to="/login" className="text-up hover:underline">Log In</Link></p>
      </div>
    </div>
  );
}