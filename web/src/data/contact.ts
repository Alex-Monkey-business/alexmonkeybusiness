/** Where to reach Alex. One place, four channels. */
export type Channel = {
  key: 'x' | 'linkedin' | 'email' | 'phone';
  value: string;
  href: string;
};

export const contact: Channel[] = [
  { key: 'x', value: '@AlexSamnoy', href: 'https://x.com/AlexSamnoy' },
  { key: 'linkedin', value: 'LinkedIn', href: 'https://www.linkedin.com/in/alexander-samn%C3%B8y-25a3071b/' },
  { key: 'email', value: 'alexander.samnoy@gmail.com', href: 'mailto:alexander.samnoy@gmail.com' },
  { key: 'phone', value: '+47 990 02 521', href: 'tel:+4799002521' },
];
