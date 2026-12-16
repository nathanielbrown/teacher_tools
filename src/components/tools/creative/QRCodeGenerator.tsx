import React, { useCallback, useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { AlertTriangle, Download, QrCode, Trash2 } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { HelpSteps, RangeSlider, SettingsPanel, ToolPanel } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadDataUrl } from '@utils';
import {
  DEFAULT_QR_SIZE,
  DEFAULT_QR_TEXT,
  MAX_QR_LENGTH,
  MAX_QR_SIZE,
  MIN_QR_SIZE,
  QR_COLOR_PRESETS,
  hasScanContrastIssue,
  sanitizeQrText,
} from './QRCodeGenerator/utils';

const HELP_INFO = (
  <HelpSteps
    titleId="qrcodegenerator.help.title"
    titleDefault="How to use"
    steps={[
      {
        id: 'qrcodegenerator.help.step1',
        defaultMessage: 'Type or paste a <b>link</b> or <b>message</b> in the box.',
      },
      {
        id: 'qrcodegenerator.help.step2',
        defaultMessage: 'Point a tablet or phone camera at the <b>QR code</b> to scan it.',
      },
      {
        id: 'qrcodegenerator.help.step3',
        defaultMessage: 'Open <b>Settings</b> to change the <b>size</b> or <b>colors</b>.',
      },
      {
        id: 'qrcodegenerator.help.step4',
        defaultMessage: 'Click <b>Download</b> to save the QR code as an image.',
      },
    ]}
  />
);

export const QRCodeGenerator: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile(1024);

  const [text, setText] = useLocalStorage<string>('qrcode_generator_text', DEFAULT_QR_TEXT);
  const [fgColor, setFgColor] = useLocalStorage<string>('qrcode_generator_fg_color', '#0f172a');
  const [bgColor, setBgColor] = useLocalStorage<string>('qrcode_generator_bg_color', '#ffffff');
  const [size, setSize] = useLocalStorage<number>('qrcode_generator_size', DEFAULT_QR_SIZE);
  const qrRef = useRef<HTMLDivElement>(null);

  const qrValue = sanitizeQrText(text);
  const contrastIssue = Boolean(qrValue) && hasScanContrastIssue(fgColor, bgColor);

  const handleReset = useCallback(() => {
    setText(DEFAULT_QR_TEXT);
    setFgColor('#0f172a');
    setBgColor('#ffffff');
    setSize(DEFAULT_QR_SIZE);
    audioEngine.playTick(settings.soundTheme);
  }, [setText, setFgColor, setBgColor, setSize, settings.soundTheme]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    hasConfig: true,
    help: HELP_INFO,
    onReset: handleReset,
  });

  const handleDownload = () => {
    if (!qrValue || !qrRef.current) return;
    const canvas = qrRef.current.querySelector('canvas');
    if (canvas) {
      downloadDataUrl(canvas.toDataURL('image/png'), `qrcode-${Date.now()}.png`);
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const handleClear = () => {
    setText('');
    audioEngine.playTick(settings.soundTheme);
  };

  const colorControls = [
    {
      id: 'qrcodegenerator.settings.code_color',
      defaultMessage: 'Code Color',
      value: fgColor,
      onChange: setFgColor,
    },
    {
      id: 'qrcodegenerator.settings.bg_color',
      defaultMessage: 'Background',
      value: bgColor,
      onChange: setBgColor,
    },
  ];

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'qrcodegenerator.settings.title',
          defaultMessage: 'Settings',
        })}
      >
        <div className="space-y-6">
          <RangeSlider
            label={
              <FormattedMessage id="qrcodegenerator.settings.size" defaultMessage="QR Size" />
            }
            value={size}
            min={MIN_QR_SIZE}
            max={MAX_QR_SIZE}
            step={20}
            displayValue={`${size}px`}
            onChange={setSize}
          />

          <div className="space-y-2.5">
            <span className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
              <FormattedMessage
                id="qrcodegenerator.settings.presets"
                defaultMessage="Quick Colors"
              />
            </span>
            <div className="flex items-center gap-2">
              {QR_COLOR_PRESETS.map((preset) => {
                const isActive =
                  fgColor.toLowerCase() === preset.fg.toLowerCase() &&
                  bgColor.toLowerCase() === preset.bg.toLowerCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setFgColor(preset.fg);
                      setBgColor(preset.bg);
                      audioEngine.playTick(settings.soundTheme);
                    }}
                    aria-label={preset.id}
                    style={{ backgroundColor: preset.fg }}
                    className={`w-9 h-9 rounded-xl border-2 transition-transform ${
                      isActive
                        ? 'border-primary scale-110'
                        : 'border-border opacity-85 hover:opacity-100'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            {colorControls.map((control) => {
              const labelText = intl.formatMessage({
                id: control.id,
                defaultMessage: control.defaultMessage,
              });
              return (
                <div key={control.id} className="space-y-2 text-left">
                  <span className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
                    {labelText}
                  </span>
                  <label className="relative block w-full h-14 rounded-2xl border-2 border-border overflow-hidden cursor-pointer">
                    <input
                      type="color"
                      value={control.value}
                      aria-label={labelText}
                      onChange={(e) => control.onChange(e.target.value)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 flex items-center justify-between px-4"
                      style={{ backgroundColor: control.value }}
                    >
                      <span className="text-xs font-black uppercase mix-blend-difference text-white">
                        {control.value}
                      </span>
                      <span className="w-6 h-6 rounded-full border-2 border-white/60" />
                    </div>
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1140}
        padding={isMobile ? 12 : 24}
        className="p-4 sm:p-6 bg-surface text-text border-border"
      >
        <div className="flex-1 flex flex-col lg:flex-row gap-5 min-h-0 w-full h-full">
          {/* Left / Top: Text & URL Entry */}
          <div className="flex-1 flex flex-col gap-4 min-h-[220px]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-primary flex items-center justify-center text-white shrink-0">
                  <QrCode size={22} strokeWidth={2.5} />
                </div>
                <div className="text-left">
                  <h2 className="text-lg sm:text-xl font-black text-text leading-tight">
                    <FormattedMessage
                      id="qrcodegenerator.title"
                      defaultMessage="QR Generator"
                    />
                  </h2>
                  <p className="text-xs font-bold text-text/60">
                    <FormattedMessage
                      id="qrcodegenerator.subtitle"
                      defaultMessage="Make your own QR code"
                    />
                  </p>
                </div>
              </div>

              {text.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text/75 hover:border-rose-300 hover:text-rose-500 transition-colors"
                >
                  <Trash2 size={14} />
                  <FormattedMessage
                    id="qrcodegenerator.action.clear"
                    defaultMessage="Clear"
                  />
                </button>
              )}
            </div>

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MAX_QR_LENGTH}
              placeholder={intl.formatMessage({
                id: 'qrcodegenerator.input.placeholder',
                defaultMessage: 'Type a link or message...',
              })}
              aria-label={intl.formatMessage({
                id: 'qrcodegenerator.input.placeholder',
                defaultMessage: 'Type a link or message...',
              })}
              className="flex-1 w-full p-4 sm:p-5 rounded-2xl border-2 border-border bg-surface-muted focus:border-primary focus:bg-surface transition-colors resize-none text-lg sm:text-xl font-bold text-text outline-none placeholder:text-text/40 custom-scrollbar"
            />

            <div className="flex items-center justify-end text-xs font-bold text-text/50 tabular-nums">
              <span data-testid="qr-char-count">
                {text.length}/{MAX_QR_LENGTH}
              </span>
            </div>
          </div>

          {/* Right / Bottom: QR Preview & Download */}
          <div className="w-full lg:w-[460px] shrink-0 bg-surface-muted border-2 border-border rounded-3xl p-4 sm:p-6 flex flex-col items-center justify-center gap-4">
            {qrValue ? (
              <div
                ref={qrRef}
                className="p-3 sm:p-4 rounded-2xl border-2 border-border bg-surface flex items-center justify-center max-w-full overflow-hidden"
              >
                <QRCodeCanvas
                  value={qrValue}
                  size={size}
                  fgColor={fgColor}
                  bgColor={bgColor}
                  level="M"
                  marginSize={4}
                  style={{ width: '100%', maxWidth: size, height: 'auto' }}
                />
              </div>
            ) : (
              <div
                data-testid="qr-empty-state"
                className="w-full max-w-[320px] aspect-square rounded-2xl border-2 border-dashed border-border bg-surface flex flex-col items-center justify-center gap-3 p-6 text-center"
              >
                <QrCode size={48} className="text-text/30" />
                <p className="text-sm font-bold text-text/60">
                  <FormattedMessage
                    id="qrcodegenerator.empty_hint"
                    defaultMessage="Type a link or message to make a QR code."
                  />
                </p>
              </div>
            )}

            {contrastIssue && (
              <div
                role="alert"
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-warning-bg border border-warning-border text-warning text-xs font-bold"
              >
                <AlertTriangle size={15} className="shrink-0" />
                <FormattedMessage
                  id="qrcodegenerator.warning.contrast"
                  defaultMessage="Low contrast — may be hard to scan"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleDownload}
              disabled={!qrValue}
              className="w-full max-w-xs py-3.5 px-6 bg-primary text-white rounded-2xl font-black uppercase tracking-wider text-xs sm:text-sm transition-all flex items-center justify-center gap-2.5 active:scale-95 disabled:opacity-40"
            >
              <Download size={18} strokeWidth={2.5} />
              <FormattedMessage
                id="qrcodegenerator.label.download"
                defaultMessage="Download"
              />
            </button>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};
