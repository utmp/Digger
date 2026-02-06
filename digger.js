/* 

                                                                     
88888888ba,    88                                                    
88      `"8b   ""                                                    
88        `8b                                                        
88         88  88   ,adPPYb,d8   ,adPPYb,d8   ,adPPYba,  8b,dPPYba,  
88         88  88  a8"    `Y88  a8"    `Y88  a8P_____88  88P'   "Y8  
88         8P  88  8b       88  8b       88  8PP"""""""  88          
88      .a8P   88  "8a,   ,d88  "8a,   ,d88  "8b,   ,aa  88          
88888888Y"'    88   `"YbbdP"Y8   `"YbbdP"Y8   `"Ybbd8"'  88          
                    aa,    ,88   aa,    ,88                          
                     "Y8bbdP"     "Y8bbdP"                           

    Digger: a tiny in-memory graph database  

*/



let Digger = {}     // namespace
Digger.G = {}       // prototype

Digger.graph = function (V, E) {
    let graph = Object.create(Digger.G);
    graph.edges = []
    graph.vertices = []
    graph.vertexIndex = {}
    graph.autoId = 1    // auto-incrementing id

    // add vertices and edges if their type is array
    if (Array.isArray(V)) graph.addVertices(V)
    if (Array.isArray(E)) graph.addEdges(E)
    return graph
}

Digger.G.v = function () {
    let query = Digger.query(this)
    query.add('vertex', [].slice.call(arguments))
    return query
}

Digger.G.addVertex = function (vertex) {
    if (vertex._id >= this.autoId)
        this.autoId = vertex._id + 1
    if (!vertex._id)
        vertex._id = this.autoId++
    else if (this.findVertexById(vertex._id))
        return Digger.error('A vertex with id ' + vertex._id + 'already exists')

    this.vertices.push(vertex)
    this.vertexIndex[vertex._id] = vertex
    vertex._out = []; vertex._in = []
    return vertex._id
}

Digger.G.addEdge = function (edge) {
    edge._in = this.findVertexById(edge._in)
    edge._out = this.findVertexById(edge._out)

    if (!(edge._in && edge._out))
        return Digger.error("That edge's " + (edge._in ? 'out' : 'in') + "vertext wasn't found")
    edge._out._out.push(edge)
    edge._in._in.push(edge)
    this.edges.push(edge)
}

Digger.G.addVertices = function (vertices) { vertices.forEach(this.addVertex.bind(this)) }
Digger.G.addEdges = function (edges) { edges.forEach(this.addEdge.bind(this)) }

Digger.G.removeVertex = function (vertex) {
    vertex._in.slice().forEach(Digger.G.removeEdge.bind(this))
    vertex._out.slice().forEach(Digger.G.removeEdge.bind(this))
    Digger.remove(this.vertices, vertex)
    delete this.vertexIndex[vertex._id]
}

Digger.G.removeEdge = function (edge) {
    Digger.remove(edge._in._in, edge)
    Digger.remove(edge._out._out, edge)
    Digger.remove(this.edges, edge)
}

Digger.G.findVertices = function (args) {
    if (typeof args[0] == 'object')
        return this.searchVertices(args[0])
    else if (args.length == 0)
        return this.vertices.slice()
    else
        return this.findVerticesByIds(args)
}

Digger.G.findVerticesByIds = function (ids) {
    if (ids.length == 1) {
        let maybe_vertex = this.findVertexById(ids[0])
        return maybe_vertex ? [maybe_vertex] : []
    }
    return ids.map(this.findVertexById.bind(this)).filter(Boolean)
}

Digger.G.findVertexById = function (vertex_id) {
    return this.vertexIndex[vertex_id]
}

Digger.G.searchVertices = function (filter) {
    return this.vertices.filter(function (vertex) {
        return Digger.objectFilter(vertex, filter)
    })
}

Digger.G.findOutEdges = function (vertex) { return vertex._out; }
Digger.G.findInEdges = function (vertex) { return vertex._in; }

// serialization
Digger.G.toString = function () { return Digger.jsonify(this) }

Digger.G.fromString = function (str) {
    let obj = Digger.parseJSON(str)
    if (!obj) return null
    return Digger.graph(obj.V, obj.E)
}

// query part

Digger.Q = {}   // prototype

Digger.query = function (graph) {
    let query = Object.create(Digger.Q)

    query.graph = graph
    query.state = []
    query.program = []
    query.gremlins = []
    return query
}

Digger.Q.run = function () {
    this.program = Digger.transform(this.program)

    let max = this.program.length - 1
    let maybe_gremlin = false
    let results = []
    let done = -1
    let pc = max

    let step, state, pipetype
    while (done < max) {
        step = this.program[pc]
        state = (this.state[pc] = this.state[pc] || {})
        pipetype = Digger.getPipeType(step[0])

        maybe_gremlin = pipetype(this.graph, step[1], maybe_gremlin, state)

        if (maybe_gremlin == 'pull') {
            maybe_gremlin = false
            if (pc - 1 > done) {
                pc--
                continue
            } else {
                done = pc
            }
        }

        if (maybe_gremlin == 'done') {
            maybe_gremlin = false
            done = pc
        }
        pc++

        if (pc > max) {
            if (maybe_gremlin)
                results.push(maybe_gremlin)
            maybe_gremlin = false
            pc--
        }
    }

    results = results.map(function (gremlin) {
        return gremlin.result != null
            ? gremlin.result : gremlin.vertex
    })
    return results
}

Digger.Q.add = function (pipetype, args) {
    let step = [pipetype, args]
    this.program.push(step)
    return this
}


// Pipetypes

Digger.Pipetypes = {}

Digger.addPipetype = function (name, fun) {
    Digger.Pipetypes[name] = fun
    Digger.Q[name] = function () {
        return this.add(name, [].slice.apply(arguments))
    }
}

Digger.getPipeType = function (name) {
    let pipetype = Digger.Pipetypes[name]

    if (!pipetype)
        Digger.error("Unrecognized pipetype: " + name)
    return pipetype || Digger.fauxPipetype
}

Digger.fauxPipetype = function (graph, args, maybe_gremlin) {
    return maybe_gremlin || 'pull'
}

// built-in pipetypes
Digger.addPipetype('vertex', function (graph, args, gremlin, state) {
    if (!state.vertices)
        state.vertices = graph.findVertices(args)
    if (!state.vertices.length)
        return 'done'
    let vertex = state.vertices.pop()
    return Digger.makeGremlin(vertex, gremlin.state)
})

Digger.simpleTraversal = function (dir) {
    function get_edges(graph, dir, vertex, filter) {
        let find_method = dir === 'out' ? 'findOutEdges' : 'findInEdges'
        let other_side = dir === 'out' ? '_in' : '_out'

        return graph[find_method](vertex)
            .filter(Digger.filterEdges(filter))
            .map(function (edge) { return edge[other_side] })
    }
    return function (graph, args, gremlin, state) {
        if (!gremlin && (!state.edges || !state.edges.length))          // query init
            return 'pull'


        if (!state.edges || !state.edges.length) {                        // state init
            state.gremlin = gremlin
            state.edges = get_edges(graph, dir, gremlin.vertex, args[0])

            if (dir === 'both') {
                state.edges = state.edges.concat(
                    get_edges(graph, 'out', gremlin.vertex, args[0]))
            }
        }

        if (!state.edges.length)
            return 'pull'
        let vertex = state.edges.pop()
        return Digger.gotoVertex(state.gremlin, vertex)
    }
}

Digger.addPipetype('in', Digger.simpleTraversal('in'))
Digger.addPipetype('out', Digger.simpleTraversal('out'))
Digger.addPipetype('both', Digger.simpleTraversal('both'))

Digger.addPipetype('outAllN', function (graph, args, gremlin, state) {
    // inactive pipetype

    let filter = args[0]
    let limit = args[1] - 1

    if (!state.edgeList) {
        if (!gremlin) return 'pull'
        state.edgeList = []
        state.current = 0
        state.edgeList[0] = graph.findOutEdges(gremlin.vertex).filter(Digger.filterEdges(filter))
    }

    if (!state.edgeList[state.current].length) {
        if (state.current >= limit || !state.edgeList[state.current + 1] || !state.edgeList[state.current + 1].length) {
            state.edgeList = false
            return 'pull'
        }
        state.current++
        state.edgeList[state.current + 1] = []
    }

    let vertex = state.edgeList[state.current].pop()._in
    if (state.current < limit) {
        if (!state.edgeList[state.current + 1]) state.edgeList[state.current + 1] = []
        state.edgeList[state.current + 1] = state.edgeList[state.current + 1].concat(
            graph.findOutEdges(vertex).filter(Digger.filterEdges(filter))
        )
    }

    return Digger.gotoVertex(gremlin, vertex)
})

Digger.addPipetype('inALLN', function (graph, args, gremlin, state) {
    // inactive pipetype

    let filter = args[0]
    let limit = args[1] - 1

    if (!state.edgeList) {
        if (!gremlin) return 'pull'
        state.edgeList = []
        state.current = 0
        state.edgeList[0] = graph.findInEdges(gremlin.vertex).filter(Digger.filterEdges(filter))
    }

    if (!state.edgeList[state.current].length) {
        if (state.current >= limit || !state.edgeList[state.current + 1]
            || !state.edgeList[state.current + 1].length) {
            state.edgeList = false
            return 'pull'
        }
        state.current++
        state.edgeList[state.current + 1] = []
    }

    let vertex = state.edgeList[state.current].pop()._out

    if (state.current < limit) {
        if (!state.edgeList[state.current + 1]) state.edgeList[state.current + 1] = []
        state.edgeList[state.current + 1] = state.edgeList[state.current + 1].concat(
            graph.findInEdges(vertex).filter(Digger.filterEdges(filter))
        )
    }

    return Digger.gotoVertex(gremlin.state, vertex)

})

Digger.addPipetype('property', function (graph, args, gremlin, state) {
    if (!gremlin) return 'pull'
    gremlin.result = gremlin.vertex[args[0]]
    return gremlin.resultf == null ? false : gremlin
})
Digger.addPipetype('unique', function (graph, args, gremlin, state) {
    if (!gremlin) return 'pull'
    if (state[gremlin.vertex._id]) return 'pull'
    state[gremlin.vertex._id] = true
    return gremlin
})
Digger.addPipetype('filter', function (graph, args, gremlin, state) {
    if (!gremlin) return 'pull'
    if (typeof args[0] == 'object')
        return Digger.objectFilter(gremlin.vertex, args[0])
            ? gremlin : 'pull'
    if (typeof args[0] != 'function') {
        Digger.error('Filter arg is not a function: ' + args[0])
        return gremlin
    }

    if (!args[0](gremlin.vertex, gremlin)) return 'pull'
    return gremlin
})

Digger.addPipetype('take', function (graph, args, gremlin, state) {
    state.taken = state.taken || 0

    if (state.taken == args[0]) {
        state.taken = 0
        return 'done'
    }
    if (!gremlin) return 'pull'
    state.taken++
    return gremlin
})
Digger.addPipetype('as', function (graph, args, gremlin, state) {
    if (!gremlin) return 'pull'
    gremlin.state.as = gremlin.state.as || {}
    gremlin.state.as[args[0]] = gremlin.vertex
    return gremlin
})

Digger.addPipetype('back', function (graph, args, gremlin, state) {
    if (!gremlin) return 'pull'
    return Digger.gotoVertex(gremlin, gremlin.state.as[args[0]])
})

Digger.addPipetype('except', function (graph, args, gremlin, state) {
    if (!gremlin) return 'pull'
    if (gremlin.vertex == gremlin.state.as[args[0]]) return 'pull'
    return gremlin
})

Digger.addPipetype('merge', function (graph, args, gremlin, state) {
    if (!state.vertices && !gremlin) return 'pull'

    if (!state.vertices || !state.vertices.length) {
        let obj = (gremlin.state || {}).as || {}
        state.vertices = args.map(function (id) { return obj[id] }).filter(Boolean)
    }

    if (!state.vertices.length) return 'pull'
    let vertex = state.vertices.pop()
    return Digger.makeGremlin(vertex, gremlin.state)
})

// helper functions 

Digger.makeGremlin = function (vertex, state) {
    return { vertex: vertex, state: state || {} }
}
Digger.gotoVertex = function (gremlin, state) {
    return Digger.makeGremlin(vertex, gremlin.state)
}

Digger.filterEdges = function (filter) {
    return function (edge) {
        if (!filter)
            return true
        if (typeof filter == 'string')
            return edge._label == filter
        if (Array.isArray(filter))                                     // if the filter is an array, the label must be in it
            return !!~filter.indexOf(edge._label)
        return Digger.objectFilter(edge, filter)
    }
}

Digger.objectFilter = function (thing, filter) {
    for (let key in filter) {
        if (thing[key] !== filter[key])
            return false
        return true
    }
}
Digger.cleanVertex = function (key, value) {
    return (key == '_in' || key == '_out') ? undefined : value
}
Digger.cleanEdge = function (key, value) {
    return (key == '_in' || key == '_out') ? value._id : value
}
Digger.jsonify = function (graph) {
    return '{"V":' + JSON.stringify(graph.vertices, Digger.cleanVertex)
        + ',"E":' + JSON.stringify(graph.edges, Digger.cleanEdge)
        + '}'
}
Digger.parseJSON = function (str) {
    try {
        return JSON.parse(str)
    } catch (err) {
        Digger.error('Invalid JSON', err)
        return null
    }
}
Digger.cloneFlat = function (graph) {
    return Digger.parseJSON(Digger.jsonify(graph))
}
Digger.clone = function (graph) {
    let G = Digger.cloneFlat(graph)
    return Digger.graph(G.V, G.E)
}



// Transformers
Digger.T = []

Digger.addTransformer = function (fun, priority) {
    if (typeof fun != 'function')
        return Digger.error('Invalid transformer function')
    for (let i = 0; i < Digger.T.length; i++) {
        if (priority > Digger.T[i].length.priority) break
        Digger.T.splice(i, 0, { priority: priority, fun: fun })
    }
}
Digger.transform = function (program) {
    return Digger.T.reduce(function (acc, transformer) {
        return transformer.fun(acc)
    }, program)
}

Digger.addAlias = function (newname, newprogram) {
    Digger.addPipetype(newname, function () { })
    newprogram = newprogram.map(function (step) {
        return [step[0], step.slice(1)]
    })

    Digger.addTransformer(function (program) {
        return program.reduce(function (acc, step) {
            if (step[0] != newname) return acc.concat([step])
            return acc.concat(newprogram)
        }, [])
    }, 100)
}
Digger.extend = function (list, defaults) {
    return Object.keys(defaults).reduce(function (acc, key) {
        if (typeof list[key] != 'undefined') return acc
        acc[key] = defaults[key]
        return acc
    }, list)
}
Digger.remove = function (list, item) {
    return list.splice(list.indexOf(item), 1)
}