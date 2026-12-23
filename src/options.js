import { t } from './i18n.js';
import { ListScene } from './ui.js';

export function openOptions(game) {
  const close = () => game.pop();
  const toggle = (name) => ({
    label: t(`ui.menu.${name}`),
    right: t(game.settings[name] ? 'ui.menu.yes' : 'ui.menu.no'),
    desc: t(`ui.menu.${name}_desc`),
    action: () => {
      game.changeSetting(name, !game.settings[name]);
      game.scene.refresh();
    },
  });
  game.push(new ListScene(game, {
    title: t('ui.menu.options'),
    entries: () => [
      {
        label: t('ui.menu.speed'),
        right: game.speedLabel,
        desc: t('ui.menu.speed_desc'),
        action: () => {
          game.cycleSpeed();
          game.scene.refresh();
        },
      },
      toggle('music'),
      toggle('sound'),
      { label: t('ui.menu.close'), action: close },
    ],
    onCancel: close,
  }));
}
