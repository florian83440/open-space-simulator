import { testFileSource, type QaCase } from '@/logic/project'
import { LOTS } from '../project/lots'

// Dépôt « techshop-api » (PHP 8.3) ouvert dans VS Code. Le bug de TS-44 (remise appliquée deux
// fois) est réellement présent dans src/Panier.php : la recette de la QA (tests/PanierTest.php)
// échoue tant que le Dev ne l'a pas corrigé. Les autres fichiers de src/ arrivent avec les lots.

export const REPO_NAME = 'techshop-api'

/** Cas de recette de TS-44 écrits par la QA avant l'arrivée des joueurs. */
export const PANIER_SEED_CASES: QaCase[] = [
  { id: 'seed-1', args: ['10x2', ''], expected: '24' },
  { id: 'seed-2', args: ['10x2', 'PROMO10'], expected: '21.6' },
]

const remise = LOTS.find((l) => l.id === 'remise')!

export const REPO_FILES: Record<string, string> = {
  'composer.json': `{
    "name": "techcorp/techshop-api",
    "description": "API de la boutique en ligne TechShop",
    "type": "project",
    "require": {
        "php": ">=8.3"
    },
    "require-dev": {
        "phpunit/phpunit": "^11.0"
    },
    "autoload": {
        "files": ["src/*.php"]
    },
    "scripts": {
        "test": "phpunit tests"
    }
}
`,
  'README.md': `# TechShop — API

Back-end PHP de la boutique en ligne du client TechShop.

## Organisation

- \`src/\` : une fonction métier par lot (un fichier par domaine). Tous les fichiers de \`src/\`
  sont chargés automatiquement (autoload Composer) : une fonction d'un fichier peut appeler
  celle d'un autre.
- \`tests/\` : recettes écrites par la QA dans l'appli Tests (fichiers générés).

## Commandes utiles (terminal)

\`\`\`bash
php -l src/Panier.php                       # vérifier la syntaxe
php -r "var_dump(totalAvecCode([['prix' => 10, 'qte' => 2]], 'PROMO10'));"
composer test                               # jouer toutes les recettes de la QA
\`\`\`

Les règles de chaque lot sont dans la spec du BA (Confluence › Spécifications) ; le contrat
(fichier, signature) est dans la story Jira.
`,
  'src/Panier.php': `<?php
// TS-44 — Panier : calcul des totaux.

const TVA = 0.2;

/**
 * Somme HT des lignes du panier.
 *
 * @param array $lignes liste de ['prix' => prix HT, 'qte' => quantité]
 */
function sousTotal(array $lignes): float
{
    $total = 0;
    foreach ($lignes as $ligne) {
        $total += $ligne['prix'] * $ligne['qte'];
    }
    return $total;
}

/**
 * Applique un code promo au panier ['lignes' => [...], 'remise' => taux].
 */
function appliquerRemise(array $panier, string $code): array
{
    if ($code === 'PROMO10') {
        $panier['remise'] = 0.1;
        foreach ($panier['lignes'] as $i => $ligne) {
            $panier['lignes'][$i]['prix'] = $ligne['prix'] * (1 - $panier['remise']);
        }
    }
    return $panier;
}

function totalTtc(array $panier): float
{
    $ht = sousTotal($panier['lignes']) * (1 - ($panier['remise'] ?? 0));
    return round($ht * (1 + TVA), 2);
}

/**
 * Total TTC du panier après application éventuelle du code promo.
 */
function totalAvecCode(array $lignes, string $code): float
{
    return totalTtc(appliquerRemise(['lignes' => $lignes], $code));
}
`,
  'tests/PanierTest.php': testFileSource(remise, PANIER_SEED_CASES, 'Julie Roux'),
  'phpunit.xml': `<?xml version="1.0" encoding="UTF-8"?>
<phpunit bootstrap="vendor/autoload.php" colors="true">
    <testsuites>
        <testsuite name="recette">
            <directory>tests</directory>
        </testsuite>
    </testsuites>
</phpunit>
`,
  '.gitignore': `/vendor/
.phpunit.result.cache
`,
}
