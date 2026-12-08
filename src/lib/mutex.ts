/**
 * Mutex async sederhana.
 *
 * Kenapa perlu: dua orang submit di detik yang sama untuk jam yang sama bisa sama-sama
 * "melihat slot kosong" lalu sama-sama membuat Zoom meeting → dua meeting bentrok di 1 lisensi.
 * Semua operasi tulis (create/cancel) diserialisasi lewat lock ini.
 *
 * Catatan scaling: ini cukup untuk 1 instance Node (VPS/Docker tunggal). Jika di-deploy
 * multi-instance / serverless, ganti dengan lock terdistribusi (Postgres advisory lock,
 * Redis SET NX, dsb.) di titik yang sama.
 */
export class Mutex {
  private tail: Promise<unknown> = Promise.resolve();

  run<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.tail.then(() => fn());
    this.tail = result.catch(() => undefined);
    return result;
  }
}
