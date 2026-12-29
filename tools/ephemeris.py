"""Rebuild from JPL de440s.bsp. Requires skyfield and numpy."""
from datetime import datetime,timezone,timedelta
from pathlib import Path
import sys
import numpy as np
from skyfield.api import load,load_file
from skyfield.framelib import ecliptic_J2000_frame
eph=load_file(sys.argv[1])
ts=load.timescale()
start=datetime(1999,12,31,16,tzinfo=timezone.utc)
end=datetime(2030,12,31,16,tzinfo=timezone.utc)
t=ts.from_datetimes([start+timedelta(hours=i*6) for i in range((end-start).days*4+1)])
r,v=(eph['earth']-eph['sun']).at(t).frame_xyz_and_velocity(ecliptic_J2000_frame)
speed=np.linalg.norm(v.km_per_s,axis=0)
dt=np.diff(t.tdb)*86400
s=np.r_[0,np.cumsum(dt*(speed[:-1]+speed[1:])/2)]
data=np.column_stack((r.km.T,s)).astype('<f8')
data.tofile(Path(__file__).resolve().parents[1]/'public/orbit.bin')
i=(datetime(2026,12,31,16,tzinfo=timezone.utc)-start).days*4
print(len(data),s[i]-s[i-1460],s[i]-s[i-8],speed[i])
