import React, { useCallback, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { AlertTriangle, Check, Copy, Download, Maximize2, QrCode, Share2, Trash2 } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { HelpSteps, ModalDialog, RangeSlider, ToolShell } from '@shared';
import { useLocalStorage } from '@hooks';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCanvasPng } from '@utils';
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
  <HelpSteps prefix="qrcodegenerator" stepCount={4} />
);

export const QRCodeGenerator: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();

  const [text, setText] = useLocalStorage<string>('qrcode_generator_text', DEFAULT_QR_TEXT);
  const [fgColor, setFgColor] = useLocalStorage<string>('qrcode_generator_fg_color', '#0f172a');
  const [bgColor, setBgColor] = useLocalStorage<string>('qrcode_generator_bg_color', '#ffffff');
  const [size, setSize] = useLocalStorage<number>('qrcode_generator_size', DEFAULT_QR_SIZE);
  const [isPresentOpen, setIsPresentOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const qrValue = sanitizeQrText(text);
  const contrastIssue = Boolean(qrValue) && hasScanContrastIssue(fgColor, bgColor);

  const handleReset = useCallback(() => {
    setText(DEFAULT_QR_TEXT);
    setFgColor('#0f172a');
    setBgColor('#ffffff');
    setSize(DEFAULT_QR_SIZE);
    audioEngine.playTick(settings.soundTheme);
  }, [setText, setFgColor, setBgColor, setSize, settings.soundTheme]);

  const handleDownload = () => {
    if (!qrValue || !qrRef.current) return;
    if (downloadCanvasPng(qrRef.current.querySelector('canvas'), `qrcode-${Date.now()}.png`)) {
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const handleClear = () => {
    setText('');
    audioEngine.playTick(settings.soundTheme);
  };

  const handleCopy = async () => {
    if (!qrValue) return;
    try {
      await navigator.clipboard?.writeText(qrValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable
    }
    audioEngine.playTick(settings.soundTheme);
  };

  const handleShare = async () => {
    if (!qrValue || !canShare) return;
    try {
      await navigator.share({ text: qrValue });
    } catch {
      // User cancelled share dialog
    }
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
    <ToolShell
      help={HELP_INFO}
      onReset={handleReset}
      settingsTitle={intl.formatMessage({
        id: 'qrcodegenerator.settings.title',
        defaultMessage: 'Settings',
      })}
      mobileBaseWidth={540}
      desktopBaseWidth={1140}
      padding={24}
      settings={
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
            <div className="flex flex-wrap items-center gap-2">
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
                    className={`w-11 h-11 rounded-xl border-2 transition-transform touch-manipulation ${
                      isActive
                        ? 'border-primary scale-105'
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
      }
    >
        <div className="flex-1 flex flex-col lg:flex-row gap-5 min-h-0 w-full h-full overflow-y-auto lg:overflow-hidden">
          {/* Left / Top: Text & URL Entry */}
          <div className="flex-1 flex flex-col gap-4 min-h-[180px] lg:min-h-[220px]">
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
              className="flex-1 min-h-[120px] lg:min-h-[220px] w-full p-4 sm:p-5 rounded-2xl border-2 border-border bg-surface-muted focus:border-primary focus:bg-surface transition-colors resize-none text-base sm:text-lg lg:text-xl font-bold text-text outline-none placeholder:text-text/40 custom-scrollbar"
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

            <div className="w-full max-w-xs flex flex-col gap-2">
              <button
                type="button"
                onClick={handleDownload}
                disabled={!qrValue}
                className="w-full min-h-[44px] py-3.5 px-6 bg-primary text-white rounded-2xl font-black uppercase tracking-wider text-xs sm:text-sm transition-all flex items-center justify-center gap-2.5 active:scale-95 disabled:opacity-40 touch-manipulation"
              >
                <Download size={18} strokeWidth={2.5} />
                <FormattedMessage
                  id="qrcodegenerator.label.download"
                  defaultMessage="Download"
                />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPresentOpen(true)}
                  disabled={!qrValue}
                  className="flex-1 min-h-[44px] px-3 py-2.5 bg-surface border-2 border-border text-text rounded-2xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-1.5 hover:border-primary/40 active:scale-95 disabled:opacity-40 transition-all touch-manipulation"
                >
                  <Maximize2 size={15} />
                  <FormattedMessage
                    id="qrcodegenerator.action.present"
                    defaultMessage="Maximize"
                  />
                </button>

                <button
                  type="button"
                  onClick={canShare ? handleShare : handleCopy}
                  disabled={!qrValue}
                  className="flex-1 min-h-[44px] px-3 py-2.5 bg-surface border-2 border-border text-text rounded-2xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-1.5 hover:border-primary/40 active:scale-95 disabled:opacity-40 transition-all touch-manipulation"
                >
                  {canShare ? (
                    <>
                      <Share2 size={15} />
                      <FormattedMessage
                        id="qrcodegenerator.action.share"
                        defaultMessage="Share"
                      />
                    </>
                  ) : copied ? (
                    <>
                      <Check size={15} className="text-success" />
                      <FormattedMessage
                        id="qrcodegenerator.action.copied"
                        defaultMessage="Copied!"
                      />
                    </>
                  ) : (
                    <>
                      <Copy size={15} />
                      <FormattedMessage
                        id="qrcodegenerator.action.copy"
                        defaultMessage="Copy"
                      />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

      <ModalDialog
        isOpen={isPresentOpen}
        onClose={() => setIsPresentOpen(false)}
        maxWidthClass="max-w-md"
        title={intl.formatMessage({
          id: 'qrcodegenerator.title',
          defaultMessage: 'QR Generator',
        })}
      >
        <div className="flex flex-col items-center gap-4 p-2">
          {qrValue && (
            <div className="p-4 rounded-2xl border-2 border-border bg-surface flex items-center justify-center w-full">
              <QRCodeCanvas
                value={qrValue}
                size={360}
                fgColor={fgColor}
                bgColor={bgColor}
                level="M"
                marginSize={4}
                style={{ width: '100%', maxWidth: 360, height: 'auto' }}
              />
            </div>
          )}
          <p className="text-xs font-bold text-text/70 break-all text-center max-w-full">
            {qrValue}
          </p>
        </div>
      </ModalDialog>
    </ToolShell>
  );
};
