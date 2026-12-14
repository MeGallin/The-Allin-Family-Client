import { useHashTarget } from '../../hooks/useHashTarget'
import { useHomeFuel } from '../../features/fuel-prices/useHomeFuel'
import { useFamilyData } from '../../features/family/useFamilyData'
import { PageHeader } from '../../components/ui/PageHeader'
import { CurrentClock } from '../../components/ui/current-clock/CurrentClock'
import { WeekPlanner } from '../../components/family/home/WeekPlanner'
import { HomePriorities } from '../../components/family/home/HomePriorities'
import { HomeRecap } from '../../components/family/home/HomeRecap'
import { HomeJobsSummary } from '../../components/family/home/HomeJobsSummary'
import { HomeDestinations } from '../../components/family/home/HomeDestinations'
import { HomeSpotlight } from '../../components/advertising/HomeSpotlight'
import './FamilyHomePage.css'

export default function FamilyHomePage() {
  const { user } = useFamilyData()
  const fuel = useHomeFuel(user.id)
  const firstName = user.familyName
  useHashTarget()
  return (
    <div className="page-stack page-enter home-page">
      <PageHeader
        title="The days ahead."
        description={'Hello, ' + firstName + '. Make room for what matters.'}
        action={<CurrentClock ownerId={user.id} />}
      />
      <HomeRecap key={user.id} ownerId={user.id} fuel={fuel.recap} />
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
    </div>
  )
}
