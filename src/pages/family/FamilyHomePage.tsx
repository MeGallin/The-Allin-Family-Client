import { format } from 'date-fns'
import { useHashTarget } from '../../hooks/useHashTarget'
import { useNow } from '../../hooks/useNow'
import { useHomeFuel } from '../../features/fuel-prices/useHomeFuel'
import { useFamilyData } from '../../features/family/useFamilyData'
import { HearthLandscape } from '../../components/ui/hearth-landscape/HearthLandscape'
import { WeekPlanner } from '../../components/family/home/WeekPlanner'
import { HomePriorities } from '../../components/family/home/HomePriorities'
import { HomeRecap } from '../../components/family/home/HomeRecap'
import { HomeJobsSummary } from '../../components/family/home/HomeJobsSummary'
import { HomeDestinations } from '../../components/family/home/HomeDestinations'
import { HomeSpotlight } from '../../components/advertising/HomeSpotlight'
import { QuickActions } from '../../components/family/QuickActions'
import './FamilyHomePage.css'

export default function FamilyHomePage() {
  const { user } = useFamilyData()
  const fuel = useHomeFuel(user.id)
  const firstName = user.familyName
  const now = new Date(useNow())
  const hour = now.getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  useHashTarget()
  return (
    <div className="page-stack page-enter home-page">
      <section className="home-greeting" aria-labelledby="home-greeting-title">
        <HearthLandscape className="home-greeting__art" />
        <div className="home-greeting__copy">
          <p className="home-greeting__date">{format(now, 'EEEE, d MMMM yyyy')}</p>
          <h1 id="home-greeting-title">
            {greeting}, <em>{firstName}.</em>
          </h1>
          <HomeRecap key={user.id} ownerId={user.id} fuel={fuel.recap} />
        </div>
      </section>
      <div className="family-home-grid">
        <WeekPlanner
          diarySpotlight={<HomeSpotlight />}
          fuel={fuel.overview}
          calendarFuel={fuel.calendar}
          calendarFuelBusy={fuel.calendarBusy}
        />
        <HomePriorities>
          <HomeJobsSummary />
          <HomeDestinations name={firstName} />
        </HomePriorities>
      </div>
      <QuickActions />
    </div>
  )
}
