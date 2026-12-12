import { useState } from "react";
import { api } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { Link, useNavigate } from "react-router-dom";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth(); // Get login from AuthContext

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    try {
      // 1. Call the FastAPI backend
      const data = await api.login(email, password);
      
      // 2. Save the token and fetch user data
      await login(data.access_token);
      
      // 3. Redirect to dashboard
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="bg-panel border border-border p-8 rounded-lg w-96 shadow-xl">
        <h2 className="text-2xl font-bold mb-6 text-center">Welcome Back</h2>
        
        {error && <div className="text-down text-sm mb-4 text-center">{error}</div>}
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input 
            type="email" 
            placeholder="Email" 
            value={email} 
            onChange={e => setEmail(e.target.value)} 
            className="bg-black border border-border p-3 rounded text-white" 
            required 
          />
          <input 
            type="password" 
            placeholder="Password" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            className="bg-black border border-border p-3 rounded text-white" 
            required 
          />
          <button 
            type="submit" 
            className="bg-up text-black font-bold p-3 rounded hover:bg-green-500 transition"
          >
            Log In
          </button>
        </form>
        
        <p className="text-muted text-sm mt-4 text-center">
          Don't have an account? <Link to="/register" className="text-up hover:underline">Register</Link>
        </p>
      </div>
    </div>
  );
}