import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Send, MapPin } from 'lucide-react';
import Section from '../Section';
import { useToast } from '../../context/ToastContext';
import DitherExplosion from '../effects/DitherExplosion';
import VenomButton from '../effects/VenomButton';

const PHONE = '03089460061';
const EMAIL = 'ta449011@gmail.com';
const WHATSAPP_LINK = `https://wa.me/92${PHONE.slice(1)}`;
const MAIL_LINK = `mailto:${EMAIL}`;

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 2C8.268 2 2 8.268 2 16c0 2.44.645 4.73 1.77 6.715L2 30l7.53-1.74A13.924 13.924 0 0016 30c7.732 0 14-6.268 14-14S23.732 2 16 2zm0 25.5c-2.24 0-4.34-.607-6.14-1.66l-.44-.26-4.47 1.033 1.057-4.33-.29-.46A11.468 11.468 0 014.5 16c0-6.34 5.16-11.5 11.5-11.5S27.5 9.66 27.5 16 22.34 27.5 16 27.5zm6.29-8.63c-.344-.172-2.037-1.005-2.352-1.12-.316-.115-.546-.172-.776.172-.23.344-.892 1.12-1.093 1.35-.2.23-.402.258-.747.086-.344-.172-1.452-.535-2.767-1.707-1.022-.913-1.712-2.04-1.912-2.384-.2-.344-.021-.53.15-.701.155-.155.344-.402.516-.603.172-.2.23-.344.344-.573.115-.23.058-.43-.029-.603-.086-.172-.776-1.87-1.063-2.56-.28-.672-.565-.58-.776-.59-.2-.01-.43-.012-.66-.012-.23 0-.603.086-.919.43-.316.344-1.207 1.18-1.207 2.877 0 1.697 1.235 3.337 1.408 3.567.172.23 2.43 3.71 5.89 5.206.822.354 1.464.565 1.965.723.826.262 1.578.225 2.172.137.663-.099 2.037-.832 2.323-1.636.287-.804.287-1.493.2-1.636-.086-.143-.316-.229-.66-.4z"/>
    </svg>
  );
}

function GmailIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
      <path d="M2 8.5v15A2.5 2.5 0 004.5 26h2.5V14.5L16 20l9-5.5V26h2.5A2.5 2.5 0 0030 23.5v-15a2.5 2.5 0 00-2.5-2.5H27l-11 6.5L5 6h-.5A2.5 2.5 0 002 8.5z" fill="#EA4335"/>
      <path d="M7 6H5l11 6.5L27 6h-2L16 11.5 7 6z" fill="#FBBC05"/>
    </svg>
  );
}

const CONTACT_ITEMS = [
  {
    href: WHATSAPP_LINK,
    label: 'Phone / WhatsApp',
    value: PHONE,
    cta: 'Chat Now →',
    Icon: WhatsAppIcon,
    iconBg: 'bg-[#25D366] text-white',
    target: '_blank',
  },
  {
    href: MAIL_LINK,
    label: 'Email',
    value: EMAIL,
    cta: 'Mail Me →',
    Icon: GmailIcon,
    iconBg: 'bg-white',
    target: undefined,
  },
];

export default function Contact() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sending, setSending] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setTimeout(() => {
      setSending(false);
      setForm({ name: '', email: '', message: '' });
      showToast('Message sent successfully! I will get back to you soon.', 'success');
    }, 1200);
  };

  return (
    <Section id="contact" index="05" align="center" title={<><span className="text-ink/35">Have a project in mind?</span><br />Let's build it <em>together</em>.</>} subtitle="Tell me what you are working on. I usually reply within a day.">
      <div className="grid gap-6 md:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="glass-card relative overflow-hidden rounded-[1.5rem]"
          >
            <div className="h-[200px] sm:h-[220px]">
              <DitherExplosion text="SAY HI" />
            </div>
            <span className="pointer-events-none absolute bottom-3 left-4 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Click to detonate · hover to scatter</span>
          </motion.div>
          {CONTACT_ITEMS.map((item, i) => (
            <motion.a
              key={item.label}
              href={item.href}
              target={item.target}
              rel={item.target ? 'noopener noreferrer' : undefined}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="glass-card group flex items-center gap-4 rounded-[1.5rem] p-4 transition-all duration-500 hover:-translate-y-1 hover:shadow-glass-hover sm:p-5"
            >
              <div className={`w-12 h-12 rounded-2xl ${item.iconBg} flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform shadow-sm`}>
                <item.Icon className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="label">{item.label}</p>
                <p className="mt-0.5 font-medium text-ink truncate">{item.value}</p>
              </div>
              <span className="hidden shrink-0 text-sm font-semibold text-ink transition-transform group-hover:translate-x-1 sm:inline">{item.cta}</span>
            </motion.a>
          ))}

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="glass-card flex items-center gap-4 rounded-[1.5rem] p-4 sm:p-5"
          >
            <div className="icon-tile w-12 h-12 shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="label">Location</p>
              <p className="mt-0.5 font-medium text-ink">Pakistan, remote or on-site</p>
            </div>
          </motion.div>
        </div>

        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="glass-card rounded-[1.5rem] p-5 sm:p-8 space-y-4"
        >
          {[
            { id: 'name',  label: 'Name',  type: 'text',  placeholder: 'Your name',        value: form.name,  onChange: (v: string) => setForm((f) => ({ ...f, name: v })) },
            { id: 'email', label: 'Email', type: 'email', placeholder: 'you@example.com',  value: form.email, onChange: (v: string) => setForm((f) => ({ ...f, email: v })) },
          ].map((field) => (
            <div key={field.id}>
              <label className="label mb-2 block">{field.label}</label>
              <input
                required
                type={field.type}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                placeholder={field.placeholder}
                className="field"
              />
            </div>
          ))}
          <div>
            <label className="label mb-2 block">Message</label>
            <textarea
              required
              rows={4}
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              placeholder="Tell me about your project..."
              className="field resize-none"
            />
          </div>
          <VenomButton type="submit" disabled={sending} className="w-full !py-3.5">
            {sending ? 'Sending...' : <><Send className="w-4 h-4" /> Send Message</>}
          </VenomButton>
        </motion.form>
      </div>
    </Section>
  );
}
