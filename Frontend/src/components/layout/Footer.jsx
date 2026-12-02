import React from 'react';
import { Link } from 'react-router-dom';
import { Brand } from '../ui/Experience';
import { InstallAppButton } from '../ui';
import { useLanguage } from '../../context/LanguageContext';
export default function Footer() {
  const { lang, t } = useLanguage(); const hi = lang === 'hi';
  const groups = [
    [hi?'खोजें':'Explore', [['/services',hi?'सभी सेवाएँ':'All services'],['/providers',hi?'स्थानीय पेशेवर':'Local professionals'],['/shops',hi?'स्थानीय दुकानें':'Local shops'],['/#how-it-works',hi?'कैसे काम करता है':'How it works']]],
    [hi?'आपके लिए':'For you', [['/customer/bookings',hi?'मेरी बुकिंग':'My bookings'],['/customer/favorites',hi?'पसंदीदा पेशेवर':'Saved professionals'],['/register?role=PROVIDER',hi?'सेवा प्रदाता बनें':'Become a provider'],['/customer/emergency',hi?'तत्काल सेवा अनुरोध':'Urgent service requests']]],
    [hi?'सेवासेतु':'SevaSetu', [['/about',hi?'हमारे बारे में':'About us'],['/contact',hi?'सहायता और संपर्क':'Support & contact'],['/privacy',hi?'गोपनीयता नीति':'Privacy policy'],['/terms',hi?'नियम और शर्तें':'Terms & conditions']]],
  ];
  return <footer className="site-footer"><div className="site-container"><div className="footer-grid"><div className="footer-brand"><Brand light/><p className="text-sm leading-relaxed mt-5 max-w-xs text-slate-300">{hi?'आपको भरोसेमंद स्थानीय पेशेवरों से जोड़ते हैं। रोज़मर्रा के कामों के लिए एक बेहतर शुरुआत।':'Connecting You With Trusted Local Professionals. A thoughtful way to take care of the everyday.'}</p><p className="mt-6 text-xs text-coral-400 font-semibold">{hi?'स्थानीय कौशल। मज़बूत समुदाय।':'Local expertise. Stronger communities.'}</p><div className="mt-4"><InstallAppButton className="!bg-primary-900/70 !text-white !border-primary-700 hover:!bg-primary-800"/></div></div>{groups.map(([title,links])=><div key={title}><h3>{title}</h3><ul>{links.map(([to,label])=><li key={to}><Link to={to}>{label}</Link></li>)}</ul></div>)}</div><div className="footer-bottom"><p>© {new Date().getFullYear()} SevaSetu. {t('allRightsReserved')}</p><p>{hi?'आपके पड़ोस के लिए, ध्यान से बनाया गया।':'Made with care for your neighborhood.'}</p></div></div></footer>;
}
