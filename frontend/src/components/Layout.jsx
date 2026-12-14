import { motion } from "framer-motion";
import Footer from "./Footer";
import Navbar from "./Navbar";

export default function Layout({ children }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#07090E] text-slate-100">
      {/* Subtle fixed ambient top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,_rgba(124,58,237,0.14),_rgba(37,99,235,0.06)_45%,_transparent_75%)]"
      />
      <Navbar />
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: "easeOut" }}
        className="relative z-10 flex-1"
      >
        {children}
      </motion.main>
      <Footer />
    </div>
  );
}
