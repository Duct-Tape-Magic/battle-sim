/** Something that happened, such as a city changing hands or a building finished. */
export interface News {
  readonly text: string
  /** Good for the player, or bad. */
  readonly good: boolean
}

interface Props {
  news: readonly News[]
  onClose: () => void
}

/**
 * What has happened that the map does not show by itself: cities taken,
 * what the new turn brought, an order refused. Fights are not written up:
 * the map plays them.
 */
export function NewsCard({ news, onClose }: Props) {
  if (news.length === 0) return null
  const tone = news.every((item) => item.good) ? 'is-won' : news.every((item) => !item.good) ? 'is-lost' : ''
  return (
    <section className={`panel battle-report ${tone}`} aria-label="News" aria-live="polite">
      <button type="button" className="button square close" onClick={onClose} aria-label="Close the news">
        ×
      </button>
      {news.map((item, index) => (
        <article key={index} className={item.good ? 'battle is-short is-won' : 'battle is-short is-lost'}>
          <p className="battle-line battle-outcome">{item.text}</p>
        </article>
      ))}
    </section>
  )
}
