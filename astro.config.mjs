import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  site: 'https://change2improve.github.io',
  base: '/tb-k344-c2i-clan-infoteca',
  trailingSlash: 'always',

  integrations: [
    starlight({
      title: 'Total Battle K344 - C2i Clan Infoteca',
      description: 'Knowledge base, guides, rules and tools for the C2i Clan in Total Battle Kingdom 344.',

      logo: {
        src: './src/assets/clan-emblem.png',
        alt: 'C2i Clan Emblem',
        replacesTitle: false,
      },

      favicon: '/favicon.png',

      customCss: [
        './src/styles/custom.css',
      ],

      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/Change2improve/tb-k344-c2i-clan-infoteca',
        },
      ],

      defaultLocale: 'root',

      locales: {
        root: {
          label: 'English',
          lang: 'en',
        },
        es: {
          label: 'Español',
          lang: 'es',
        },
        pt: {
          label: 'Português',
          lang: 'pt-BR',
        },
        fr: {
          label: 'Français',
          lang: 'fr',
        },
      },

      sidebar: [
        {
          label: 'C2i Clan',
          translations: {
            es: 'Clan C2i',
            'pt-BR': 'Clã C2i',
            fr: 'Clan C2i',
          },
          items: [
            { slug: 'clan/welcome' },
            { slug: 'clan/rules' },
          ],
        },
        {
          label: 'Kingdom 344',
          translations: {
            es: 'Reino 344',
            'pt-BR': 'Reino 344',
            fr: 'Royaume 344',
          },
          items: [
            { slug: 'kingdom/roe' },
            { slug: 'kingdom/compensation' },
            { slug: 'kingdom/ukp' },
          ],
        },
        {
          label: 'Game Guides',
          translations: { es: 'Guías de juego', 'pt-BR': 'Guias do jogo', fr: 'Guides du jeu' },
          items: [
            { slug: 'guides/citadels' },
            { slug: 'guides/captains' },
            { slug: 'guides/crypts' },
            { slug: 'guides/strategies' },
          ],
        },
        {
          label: 'Game Events',
          translations: { es: 'Eventos de juego', 'pt-BR': 'Eventos do jogo', fr: 'Événements du jeu' },
          items: [
            { slug: 'events/dark-omens' },
          ],
        },
        {
          label: 'Tools & Calculators',
          translations: { es: 'Herramientas y calculadoras', 'pt-BR': 'Ferramentas e calculadoras', fr: 'Outils et calculateurs' },
          items: [
            { slug: 'tools/roe-calculator' },
            { slug: 'tools/chat-formatter' },
          ],
        },
        {
          label: 'Learning & Certification',
          translations: { es: 'Aprendizaje y certificación', 'pt-BR': 'Aprendizado e certificação', fr: 'Apprentissage et certification' },
          items: [
            { slug: 'learning/roe-ukp-certification' },
          ],
        },
        { slug: 'changelog' },
      ],
    }),
  ],
});
