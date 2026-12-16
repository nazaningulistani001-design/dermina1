import { Eye, EyeOff, Lock, LogIn, ShieldCheck, User } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";

export default function AdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [visible, setVisible] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const login = trpc.auth.passwordLogin.useMutation({ onSuccess: () => window.location.reload() });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    login.mutate({ username, password, remember });
  };

  return <div className="login-page" dir="rtl">
    <section className="login-art" aria-hidden="true">
      <div className="login-sign">
        <img src="/brand/logo-mark-gold.png" alt="" />
        <strong>DERMINA</strong>
        <span>مراقبت آگاهانه، زیبایی سالم.</span>
        <small dir="ltr">Cosmetics, Personal Care &amp; Hygiene Store</small>
      </div>
    </section>
    <main className="login-side">
      <div className="login-card">
        <img className="login-mark" src="/brand/logo-mark.png" alt="DERMINA" />
        <div className="login-word">DERMINA</div>
        <div className="login-rule" dir="ltr"><span>Admin Panel</span></div>
        <h1>به پنل مدیریت خوش آمدید</h1>
        <p>برای ادامه، لطفاً وارد حساب کاربری خود شوید</p>
        <form onSubmit={submit}>
          <label className="login-field"><User size={19} /><input dir="rtl" required minLength={3} autoComplete="username" autoCapitalize="none" placeholder="نام کاربری" aria-label="نام کاربری" value={username} onChange={event => setUsername(event.target.value)} /></label>
          <label className="login-field"><Lock size={19} /><input required minLength={8} type={visible ? "text" : "password"} autoComplete="current-password" placeholder="رمز عبور" aria-label="رمز عبور" value={password} onChange={event => setPassword(event.target.value)} />
            <button type="button" aria-label={visible ? "پنهان کردن رمز" : "نمایش رمز"} onClick={() => setVisible(!visible)}>{visible ? <Eye size={18} /> : <EyeOff size={18} />}</button></label>
          <div className="login-options">
            <label><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} /> مرا به خاطر بسپار</label>
            <button type="button" onClick={() => setShowHelp(!showHelp)}>رمز عبور را فراموش کرده‌اید؟</button>
          </div>
          {showHelp && <div className="login-help">بازیابی خودکار رمز هنوز فعال نیست. برای تنظیم رمز تازه با مسئول فنی فروشگاه تماس بگیرید.</div>}
          {login.error && <div className="error-banner">{login.error.message}</div>}
          <button className="login-submit" disabled={login.isPending}><LogIn size={19} /> {login.isPending ? "در حال ورود…" : "ورود به سیستم"}</button>
        </form>
        <div className="login-safe"><ShieldCheck size={15} /> ورود امن مخصوص مدیر فروشگاه</div>
        <Link href="/">بازگشت به فروشگاه</Link>
      </div>
    </main>
  </div>;
}
