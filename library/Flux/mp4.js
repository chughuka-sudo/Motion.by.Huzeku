/* One silent AVC track. WebCodecs supplies length-prefixed samples and the
   AVCDecoderConfigurationRecord. The player can start reading before mdat. */
window.FluxMP4 = (() => {
  'use strict';
  const fps = 30;
  const u16 = n => [n >>> 8, n & 255];
  const u32 = n => [...u16(n >>> 16), ...u16(n & 65535)];
  const zero = n => Array(n).fill(0);
  const ascii = s => Array.from(s, c => c.charCodeAt(0));
  const box = (name, ...parts) => {
    const data = parts.flat();
    return [...u32(8 + data.length), ...ascii(name), ...data];
  };
  const full = (name, flags, ...parts) => box(name, u32(flags), ...parts);

  function mux(width, height, config, samples, keys) {
    const one = u32(1);
    const matrix = [65536,0,0,0,65536,0,0,0,1 << 30].flatMap(u32);
    const timing = [...zero(8), ...u32(fps), ...u32(samples.length)];
    const fileType = box('ftyp', ascii('isom'), u32(512), ascii('isomiso2avc1mp41'));
    const track = full('tkhd', 7, zero(8), one, zero(4), u32(samples.length),
      zero(16), matrix, u32(width << 16), u32(height << 16));
    const format = box('avc1', zero(6), u16(1), zero(16), u16(width), u16(height),
      u32(72 << 16), u32(72 << 16), zero(4), u16(1), zero(32), u16(24), u16(65535),
      box('avcC', Array.from(config)));
    const header = full('mvhd', 0, timing, u32(65536), u16(256), zero(10), matrix, zero(24), u32(2));

    // One contiguous chunk, one tick per frame. All offsets are 32-bit for
    // these short loops. stss sample numbers start at 1.
    function movie(offset) {
      const table = box('stbl',
        full('stsd', 0, one, format),
        full('stts', 0, one, u32(samples.length), one),
        full('stss', 0, u32(keys.length), keys.flatMap(u32)),
        full('stsc', 0, one, one, u32(samples.length), one),
        full('stsz', 0, u32(0), u32(samples.length), samples.flatMap(s => u32(s.length))),
        full('stco', 0, one, u32(offset)));
      const info = box('minf', full('vmhd', 1, zero(8)),
        box('dinf', full('dref', 0, one, full('url ', 1))), table);
      const media = box('mdia',
        full('mdhd', 0, timing, u16(0x55c4), zero(2)),
        full('hdlr', 0, zero(4), ascii('vide'), zero(12), ascii('VideoHandler\0')), info);
      return box('moov', header, box('trak', track, media));
    }
    const offset = fileType.length + movie(0).length + 8;
    const size = samples.reduce((sum, s) => sum + s.length, 8);
    const head = new Uint8Array([...fileType, ...movie(offset), ...u32(size), ...ascii('mdat')]);
    return new Blob([head, ...samples], { type: 'video/mp4' });
  }

  function settings(width, height) {
    return {
      codec: 'avc1.42001f', width, height, bitrate: 10000000, framerate: fps,
      avc: { format: 'avc' }, latencyMode: 'realtime'
    };
  }

  async function supported(width, height) {
    if (!window.VideoEncoder || !window.VideoFrame) return false;
    try {
      return (await VideoEncoder.isConfigSupported(settings(width, height))).supported;
    } catch {
      return false;
    }
  }

  async function encode(renderer, seconds, signal, progress) {
    const { canvas, time } = renderer;
    const { width, height } = canvas;
    const count = Math.round(fps * seconds);
    const samples = [], keys = [];
    let config, failure;
    const stamp = i => Math.round(i * 1000000 / fps);
    const encoder = new VideoEncoder({
      error: error => { failure = error; },
      output(chunk, metadata) {
        const description = metadata.decoderConfig?.description;
        if (description) config = new Uint8Array(description);
        // This simple track has no composition offsets or missing frames.
        if (chunk.timestamp !== stamp(samples.length)) {
          failure = new Error('Unsupported AVC output order');
          return;
        }
        if (chunk.type === 'key') keys.push(samples.length + 1);
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        samples.push(data);
      }
    });
    try {
      encoder.configure(settings(width,height));
      for (let i = 0; i < count; i++) {
        // Keep memory bounded, give slower encoders time, and allow cancellation.
        if (i % 3 === 0 || encoder.encodeQueueSize > 2) {
          do {
            await new Promise(resolve => setTimeout(resolve, 0));
            if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
            if (failure) throw failure;
          } while (encoder.encodeQueueSize > 2);
        }
        renderer.render((time + i/count) % 1);
        const frame = new VideoFrame(canvas, { timestamp: stamp(i), duration: stamp(i+1) - stamp(i) });
        try {
          encoder.encode(frame, { keyFrame: i % (fps*2) === 0 });
        } finally {
          frame.close();
        }
        progress((i+1)/count);
      }
      await encoder.flush();
      if (failure) throw failure;
      if (!config || samples.length !== count || keys[0] !== 1) throw new Error('Incomplete AVC track');
      return mux(width, height, config, samples, keys);
    } finally {
      if (encoder.state !== 'closed') encoder.close();
    }
  }

  return { supported, encode };
})();
