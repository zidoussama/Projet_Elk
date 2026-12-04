import React from 'react'
import AppBar from '../components/appbar'
import Footer from '../components/footer'


function KibanaDashboard() {
  return (
    <div>
    <div className="files-page">
      <AppBar activeItem="Kibana" />
      <iframe
      title="LogSight analytics"
      src="http://localhost:5601/app/dashboards#/view/logsight-operations-overview?embed=true&_g=%28%29&hide-filter-bar=true"
      style={{ width: '100%', height: '85vh', border: 0 }}
    />
      <Footer />
    </div>
    </div>
  )
}
export default KibanaDashboard

