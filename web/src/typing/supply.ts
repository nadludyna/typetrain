// The words of a round that come while it is typed: one request after another, a few words ahead of the typist.

/** What a supply asks of the typing screen, and tells it. */
interface Needs<Words> {
  /** the next words; none when the round has all of them */
  next(): Promise<Words>;
  /** the round is still the one being typed: words for another one are of no use */
  current(): boolean;
  came(words: Words): void;
  failed(): void;
  /** the last request is over, whether its words came or not */
  idle(): void;
}

export class Supply<Words> {
  private asked = 0; // requests made and not over yet
  private missed = false; // words that did not come: the next request gets them, as it asks with all the round has
  private queue = Promise.resolve();

  constructor(private needs: Needs<Words>) {}

  /** waiting: words are on their way. */
  get waiting() {
    return this.asked > 0;
  }

  /** owed: the round waits for words, on their way or not: a round put aside asks for them again when it comes back. */
  get owed() {
    return this.waiting || this.missed;
  }

  /** ask asks for more words, once the requests before it are over. */
  ask() {
    const { next, current, came, failed, idle } = this.needs;
    this.asked++;
    this.queue = this.queue.then(async () => {
      try {
        if (current()) {
          const words = await next();
          this.missed = false;
          came(words);
        }
      } catch {
        this.missed = true;
        failed();
      } finally {
        this.asked--;
        if (!this.waiting && current()) idle();
      }
    });
  }
}
