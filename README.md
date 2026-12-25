# ⚔️ Total Battle K344 - C2i Clan Infoteca

A community-driven knowledge base, guides, rules and interactive tools
for the C2i Clan in Total Battle Kingdom 344.

## 🌐 Website

- [English](https://change2improve.github.io/tb-k344-c2i-clan-infoteca/)
- [Español](https://change2improve.github.io/tb-k344-c2i-clan-infoteca/es/)

## 🎯 Project Objectives

- Centralize and organize clan knowledge.
- Provide easy access to clan rules and Kingdom 344 Rules of Engagement (RoE).
- Create practical game guides and strategies.
- Develop useful calculators and interactive tools.
- Support multiple languages.
- Improve collaboration and knowledge sharing among clan members.

## 📚 Knowledge Base

### Available Documentation

- Welcome to C2i
- C2i Clan Rules
- K344 Rules of Engagement (RoE)
- K344 Compensation Table (Guidelines)
- United Kingdom Pact (UKP)
- Citadels Guide

### Planned Documentation

- Captains Guide
- Crypts Guide
- Game Strategies and Tips
- Additional game guides and reference materials

## 🛠️ Tools

### Available Tools

#### K344 RoE Compensation Calculator

An interactive calculator for estimating compensation according to
the Kingdom 344 compensation guidelines.

Features include:

- English and Spanish user interface.
- Desktop and mobile support.
- Dynamic loss management.
- Automatic grouping of equivalent losses.
- Support for abbreviated quantities (K, M and B).
- Optional player names.
- Optional court fees.
- Detailed compensation summary.
- Separate silver compensation and resource returns.
- Automatic generation of reports in English.
- Automatic splitting into messages of up to 900 characters.
- Copy-to-clipboard functionality.
- Client-side calculation without requiring user registration.

The calculator provides estimates only. It does not determine
whether an RoE violation has occurred or whether compensation is due.

### Planned Tools

- RoE Certification Exam
- Chest Counter using OCR and image recognition
- Additional game calculators and utilities

## 🌐 Languages

- English — Default language
- Spanish — Secondary language
- Additional languages — To be considered

## 💻 Technology

- GitHub
- Astro
- Starlight
- Markdown and MDX
- JavaScript / TypeScript
- JSON
- Node.js
- GitHub Actions
- GitHub Pages

## 📂 Project Structure

```text
.github/workflows/    Automated testing, build and deployment
src/
  assets/             Website assets
  components/         Reusable Astro components
  content/docs/       English and Spanish documentation
  data/               Structured game data and calculation parameters
  lib/                Calculation engines and application logic
  styles/             Custom website styles
tests/                Automated tests
```

The project separates documentation, structured data, calculation
logic and user interfaces to improve maintainability, testing
and code reuse.

## 🔧 Local Development

### Requirements

- Node.js 24.24.0
- npm 11.21.3
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/Change2improve/tb-k344-c2i-clan-infoteca.git
cd tb-k344-c2i-clan-infoteca
```

Install the project dependencies:

```bash
npm install
```

### Development Server

```bash
npm run dev
```

### Automated Tests

```bash
npm test
```

The automated test suite validates calculation logic, input validation,
loss aggregation, court fees and report generation.

### Production Build

```bash
npm run build
```

### Production Preview

```bash
npm run preview
```

## ⚙️ Continuous Integration and Deployment

GitHub Actions automatically executes the following workflow
when changes are pushed to the main branch:

1. Test Infoteca
2. Build Infoteca
3. Deploy Infoteca

The build starts only after all automated tests pass.

The website is deployed to GitHub Pages only after the tests
and production build have completed successfully.

## 🚀 Project Status

The first public version (v0.1.0) was released on December 25, 2026.

Version 0.2.0 introduces the initial bilingual knowledge base,
the Citadels Guide and the first interactive game calculator.

The project now combines public documentation, game guides
and interactive tools in a single platform.

Future development may include:

- Additional game guides and reference materials.
- New calculators and optimization tools.
- OCR and image recognition tools.
- Authentication and role-based access control.
- Authorized game data integrations.
- AI-assisted tools and knowledge retrieval.

## 🤝 Contributions

Suggestions, corrections and contributions from C2i Clan members
and the Total Battle community are welcome.

## 📄 License

Original software developed as part of this project is licensed
under the MIT License.

Third-party content, game assets, trademarks and externally sourced
rules remain subject to their respective rights and permissions.

## ⚠️ Disclaimer

This is an independent, unofficial community project.

It is not affiliated with, endorsed by or sponsored by
Total Battle or Scorewarrior.
