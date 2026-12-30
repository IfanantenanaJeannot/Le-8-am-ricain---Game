import { X } from 'lucide-react';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RulesModal({ isOpen, onClose }: RulesModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
    >
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-xl bg-[#072618] border border-[#d4af37]/45 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 id="rules-title" className="font-display text-2xl font-bold text-[#f8f5ec]">
            Règles · Le 8 Américain
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les règles"
            className="p-2 rounded-lg text-[#c5d9cd] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto thin-scroll space-y-5 text-sm text-[#dce8e1] leading-relaxed">
          <section>
            <h3 className="font-semibold text-[#f1d479] text-base mb-1.5">
              Objectif & matériel
            </h3>
            <p>
              Jeu de <strong>54 cartes</strong> (52 classiques + 2 Jokers). Chaque joueur reçoit{' '}
              <strong>7 cartes</strong> (ou 8 selon la configuration de la salle). La première
              carte du talon est choisie neutre pour un départ équitable. La partie s’enchaîne en
              plusieurs manches jusqu’à ce qu’un joueur atteigne <strong>500 points</strong> : le
              score le plus bas remporte la victoire finale.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-[#f1d479] text-base mb-1.5">
              Jouer une carte
            </h3>
            <p>
              À votre tour, posez une carte de la <strong>même couleur</strong>, de la{' '}
              <strong>même valeur</strong>, ou un <strong>8 / Joker</strong>. Pour piocher,
              <strong> cliquez directement sur la pioche au milieu de la table</strong>. Si aucune
              carte n’est jouable, la pioche est déclenchée <strong>automatiquement</strong> (et
              le tour passe automatiquement si la carte piochée n’est pas jouable). Si la pioche
              est vide, le talon (sauf la carte du dessus) est mélangé automatiquement.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-[#f1d479] text-base mb-1.5">
              Effets des cartes spéciales (sans empilement +2/+4)
            </h3>
            <ul className="space-y-1.5 list-disc pl-5">
              <li>
                <strong>8</strong> : jouable partout, permet de changer la couleur demandée.
              </li>
              <li>
                <strong>As</strong> : attaque +2 cartes sur les 2 joueurs suivants consécutifs
                s’ils n’ont pas d’As pour parer (sans cumuler le nombre de cartes au-delà de 2).
              </li>
              <li>
                <strong>2</strong> : le joueur suivant doit jouer un 2, une carte de la même
                couleur, ou piocher 2 cartes (sans empilement).
              </li>
              <li>
                <strong>7</strong> : fait sauter le tour du joueur suivant.
              </li>
              <li>
                <strong>10</strong> : le joueur qui le pose rejoue immédiatement.
              </li>
              <li>
                <strong>Valet (V)</strong> : inverse le sens du jeu (à 2 joueurs, permet de
                rejouer).
              </li>
              <li>
                <strong>Joker</strong> : jouable partout, fait piocher 4 cartes au joueur suivant
                et permet de choisir la couleur.
              </li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-[#f1d479] text-base mb-1.5">
              Interdiction de finir avec un 8 & annonce « Carte »
            </h3>
            <p>
              Il est <strong>interdit de gagner en posant un 8</strong> comme dernière carte. S’il
              ne vous reste qu’un 8, vous devez piocher. Dès qu’il vous reste <strong>1 seule
              carte</strong>, cliquez sur le bouton <strong>« Carte »</strong> avant la fin du
              tour suivant : en cas d’oubli, vous piochez <strong>2 cartes de pénalité</strong>.
              Les IA annoncent « Carte » automatiquement.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-[#f1d479] text-base mb-1.5">
              Décompte des points & médailles
            </h3>
            <p className="mb-2">
              Le gagnant d’une manche marque <strong>0 point</strong>. Les autres additionnent
              leur main restante : <strong>8 et Joker = 50 pts</strong> ·{' '}
              <strong>As, 2 et Valet = 20 pts</strong> ·{' '}
              <strong>10, Dame et Roi = 10 pts</strong> ·{' '}
              <strong>Autres cartes = valeur nominale</strong>.
            </p>
            <p>
              À chaque manche : <strong>1er = Or (3 pts)</strong>,{' '}
              <strong>2e = Argent (2 pts)</strong>, <strong>3e = Bronze (1 pt, dès 3 joueurs)</strong>.
              En cas d’égalité de manche, on départage au nombre de cartes restantes puis à l’ordre
              de jeu. En fin de partie, le score total le plus bas gagne ; en cas d’égalité, le
              cumul de points de médailles l’emporte.
            </p>
          </section>
        </div>

        <div className="px-6 py-3.5 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#d4af37] text-[#141a16] font-semibold text-sm hover:bg-[#e5c24f] cursor-pointer"
          >
            Compris
          </button>
        </div>
      </div>
    </div>
  );
}
