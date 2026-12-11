import 'video.js/dist/video-js.css';
import classroomStyles from './classroom-video.module.css';

export const classroomPlaybackRates = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function classroomControlBar(videojs, fullscreen) {
  if (!videojs.getComponent('ClassroomAudioButton')) {
    const AudioTrackButton = videojs.getComponent('AudioTrackButton');
    const MenuItem = videojs.getComponent('MenuItem');
    class ClassroomAudioButton extends AudioTrackButton {
      createItems() {
        const items = super.createItems();
        this.hideThreshold_ = 0;
        return items.length ? items : [new MenuItem(this.player(), {
          label: 'Original audio', selectable: true, selected: true
        })];
      }
    }
    videojs.registerComponent('ClassroomAudioButton', ClassroomAudioButton);
  }
  if (fullscreen && !videojs.getComponent('ClassroomFullscreenButton')) {
    const Button = videojs.getComponent('Button');
    class ClassroomFullscreenButton extends Button {
      constructor(player, options) {
        super(player, options);
        this.setExpanded(false);
      }

      buildCSSClass() {
        return 'vjs-fullscreen-control ' + super.buildCSSClass();
      }

      handleClick() {
        this.options_.toggle();
      }

      setExpanded(expanded) {
        this.controlText(expanded ? 'Exit full screen' : 'Full screen');
        this.setIcon(expanded ? 'fullscreen-exit' : 'fullscreen-enter');
        this.el().setAttribute('aria-pressed', String(expanded));
      }
    }
    videojs.registerComponent('ClassroomFullscreenButton', ClassroomFullscreenButton);
  }

  return {
    children: ['playToggle', 'currentTimeDisplay', 'timeDivider', 'durationDisplay',
      'progressControl', 'volumePanel', 'classroomAudioButton', 'subsCapsButton', 'playbackRateMenuButton',
      fullscreen ? 'classroomFullscreenButton' : 'fullscreenToggle'],
    volumePanel: { inline: false },
    ...(fullscreen && { classroomFullscreenButton: { toggle: fullscreen } }),
  };
}

export function installClassroomControls(player) {
  const bar = player.getChild('controlBar').el();
  const reveal = document.createElement('button');
  reveal.type = 'button';
  reveal.className = classroomStyles.reveal;
  reveal.setAttribute('aria-label', 'Show playback controls');
  bar.append(reveal);
  let idleTimer;
  function wakeControls() {
    delete bar.dataset.resting;
    player.clearTimeout(idleTimer);
    if (!player.paused()) {
      idleTimer = player.setTimeout(() => { bar.dataset.resting = 'true'; }, 2500);
    }
  }
  reveal.onclick = () => {
    wakeControls();
    player.userActive(true);
    player.controlBar.playToggle.focus();
  };
  player.on(['play', 'pause', 'ended', 'pointermove', 'pointerdown', 'pointerup', 'keydown', 'focusin'], wakeControls);
}
