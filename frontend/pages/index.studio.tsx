import type {GetServerSideProps} from 'next'
import Home from '../components/Home'
import {getPublic} from '../reader/server'
import {storyPath, type Summary} from '../reader/model'

type Props = {pick: Summary | null}

export const getServerSideProps: GetServerSideProps<Props> = async ({res}) => {
  const picks = await getPublic<Summary[]>('pick', res).catch(() => [])
  return {props: {pick: picks?.[0] ?? null}}
}

export default function StudioHome({pick}: Props) {
  return (
    <Home>
      {pick && (
        <section className="home-pick">
          <strong>置顶文章</strong>
          <a href={storyPath(pick.slug)}>{pick.title}<span aria-hidden="true"> ↗</span></a>
        </section>
      )}
    </Home>
  )
}
